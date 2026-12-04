"""Společný testovací harness pro hru Balrog.

Hra se spouští v headless Chromiu s:
  * seedovaným Math.random (deterministická náhoda),
  * virtuálním časem (requestAnimationFrame, setTimeout, setInterval, performance.now),
    snímky se krokují ručně funkcí __step(n),
  * adaptérem T, přes který testy čtou/zapisují stav hry stejně ve staré verzi
    (jeden velký skript s globálními proměnnými) i v nové verzi (ES moduly).

Díky tomu lze spustit stejný scénář na obou verzích a porovnat otisky stavu.
"""
import json
import os
import socket
import subprocess
import sys
import time
from contextlib import contextmanager

from playwright.sync_api import sync_playwright

ZDE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(ZDE)

INIT_JS = r"""
(()=>{
  let seed=12345;
  const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  Math.random=rnd;
  window.__seed=s=>{seed=s>>>0};
  let vt=0,tid=1;const RA=[],TM=[];
  window.__raf=RA;
  window.requestAnimationFrame=f=>{RA.push(f);return RA.length};
  window.cancelAnimationFrame=()=>{};
  performance.now=()=>vt;
  const add=(f,ms,a,iv)=>{const id=tid++;TM.push({id,t:vt+(+ms||0),f,a,iv});return id};
  window.setTimeout=(f,ms,...a)=>add(f,ms,a,0);
  window.setInterval=(f,ms,...a)=>add(f,ms,a,Math.max(1,+ms||0));
  window.clearTimeout=window.clearInterval=id=>{const i=TM.findIndex(x=>x.id===id);if(i>=0)TM.splice(i,1)};
  window.__errs=[];
  // přehrávání zvuku/videa v testu vypnuto: postup prologu by se jinak řídil skutečným časem nahrávky
  HTMLMediaElement.prototype.play=function(){return Promise.reject(new DOMException('test','NotAllowedError'))};
  // síť mimo vlastní server je v testu vypnutá deterministicky (okamžitá chyba místo čekání)
  const f0=window.fetch.bind(window);
  window.fetch=(u,o)=>{const url=String(u&&u.url||u);if(/^https?:/i.test(url)&&!url.startsWith(location.origin))return Promise.reject(new TypeError('test: offline'));return f0(u,o)};
  window.WebSocket=class{constructor(){this.readyState=3;setTimeout(()=>{this.onerror&&this.onerror({});this.onclose&&this.onclose({})},50)}send(){}close(){}addEventListener(){}removeEventListener(){}};
  window.__step=n=>{for(let k=0;k<n;k++){vt+=16.667;
    for(;;){TM.sort((a,b)=>a.t-b.t||a.id-b.id);const x=TM[0];if(!x||x.t>vt)break;
      if(x.iv)x.t+=x.iv;else TM.shift();
      try{if(typeof x.f==='function')x.f(...x.a)}catch(e){window.__errs.push('timer: '+(e&&e.stack||e))}}
    const fs=RA.splice(0);
    for(const f of fs){try{f(vt)}catch(e){window.__errs.push('raf: '+(e&&e.stack||e))}}}};
})();
"""

# Adaptér T: jednotný přístup ke stavu hry.
#  - stará verze: globální lexikální proměnné skriptu, dostupné přes nepřímý eval
#  - nová verze: sdílený stav (modul stav.js, objekt S) + exporty všech modulů z importmapy
PRELUDE_JS = r"""
async()=>{
  const im=document.querySelector('script[type=importmap]');
  if(!im){
    const ge=(0,eval);
    window.T=new Proxy({},{get:(_,k)=>{if(typeof k!=='string')return undefined;try{return ge(k)}catch(e){return undefined}},
      set:(_,k,v)=>{window.__v=v;ge(k+'=window.__v');return true},has:(_,k)=>{try{ge(k);return true}catch(e){return false}}});
    return 'stara';
  }
  const map=JSON.parse(im.textContent).imports;
  const mods=[];for(const k of Object.keys(map))if(k.endsWith('.js'))mods.push(await import(k));
  const st=mods.find(m=>m.S&&m.S.__stav)?.S;
  window.T=new Proxy({},{get:(_,k)=>{if(typeof k!=='string')return undefined;if(st&&k in st)return st[k];for(const m of mods)if(k in m)return m[k];return undefined},
    set:(_,k,v)=>{if(st&&k in st){st[k]=v;return true}throw new Error('T: nelze zapsat '+k+' (není ve sdíleném stavu)')},
    has:(_,k)=>(st&&k in st)||mods.some(m=>k in m)});
  return 'moduly';
}
"""

# Otisk stavu: projde zadané kořeny a posbírá čísla/řetězce (zaokrouhlená), přeskočí funkce, DOM, obrázky.
FP_JS = r"""
(roots)=>{
  const out=[];const seen=new Set();
  const walk=(v,d,p)=>{
    if(d>6||out.length>200000)return;
    const t=typeof v;
    if(v===null||v===undefined){out.push(p+'=_');return}
    if(t==='number'){out.push(p+'='+(Number.isFinite(v)?Math.round(v*1000)/1000:String(v)));return}
    if(t==='string'||t==='boolean'){out.push(p+'='+v);return}
    if(t!=='object')return;
    if(seen.has(v))return;seen.add(v);
    if(ArrayBuffer.isView(v)){out.push(p+'#'+v.length);return}
    const pr=Object.getPrototypeOf(v);
    if(Array.isArray(v)){v.forEach((x,i)=>walk(x,d+1,p+'['+i+']'));return}
    if(pr!==Object.prototype&&pr!==null)return;
    for(const k of Object.keys(v).sort())walk(v[k],d+1,p+'.'+k);
  };
  for(const r of roots)walk(T[r],0,r);
  if(roots.includes('#obraz')){const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let q=2166136261;for(let i=0;i<d.length;i+=7){q^=d[i];q=Math.imul(q,16777619)}out.push('#obraz='+(q>>>0).toString(16))}
  let h=2166136261;const s=out.join('|');
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return {hash:(h>>>0).toString(16),n:out.length,lines:out};
}
"""


def volny_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


@contextmanager
def server(koren=REPO):
    port = volny_port()
    p = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "-d", koren],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=.2).close()
                break
            except OSError:
                time.sleep(.1)
        yield f"http://127.0.0.1:{port}"
    finally:
        p.terminate()
        p.wait()


class Hra:
    """Jedna instance hry v prohlížeči."""

    def __init__(self, pw, url, sirka=1422, vyska=800):
        self.b = pw.chromium.launch()
        self.pg = self.b.new_page(viewport={"width": sirka, "height": vyska})
        self.chyby = []
        self.pg.on("pageerror", lambda e: self.chyby.append(str(e)))
        self.pg.add_init_script(INIT_JS)
        self.pg.goto(url + "/index.html")
        # počkat, až se načtou obrázky a hra zaregistruje herní smyčku
        for _ in range(200):
            if self.pg.evaluate("()=>window.__raf.length>0"):
                break
            self.pg.wait_for_timeout(50)
        else:
            raise RuntimeError("hra nespustila herní smyčku: " + "; ".join(self.chyby))
        self.pg.wait_for_timeout(300)  # dokončit fetch hodnoty.json apod.
        self.verze = self.pg.evaluate(PRELUDE_JS)
        # všechny obrázky předem dekódovat – jinak velké obrázky (mapa) dekóduje prohlížeč na pozadí
        # a první vykreslení závisí na zatížení počítače (nestabilní otisk obrazu)
        self.pg.evaluate("async()=>{const I=T.img||{};await Promise.all(Object.values(I).map(i=>i&&i.decode?i.decode().catch(()=>{}):0))}")

    def js(self, kod, arg=None):
        return self.pg.evaluate(kod, arg)

    def krok(self, n=1):
        self.pg.evaluate("n=>window.__step(n)", n)

    def klavesa(self, kod, dolu=True):
        (self.pg.keyboard.down if dolu else self.pg.keyboard.up)(kod)

    def otisk(self, koreny):
        return self.pg.evaluate(FP_JS, koreny)

    def chyby_vse(self):
        return self.chyby + self.pg.evaluate("()=>window.__errs")

    def zavri(self):
        self.b.close()


def maska_khazad():
    with open(os.path.join(ZDE, "data", "maska_khazad.txt")) as f:
        return f.read().strip()


def prehrat(hra, osa, celkem, otisky_kazdych, koreny):
    """Přehraje časovou osu vstupů [(snímek, 'down'|'up'|'js', hodnota)] a vrací otisky."""
    osa = sorted(osa, key=lambda x: x[0])
    vysl = []
    f = 0
    i = 0
    while f < celkem:
        while i < len(osa) and osa[i][0] <= f:
            _, typ, hod = osa[i]
            if typ == "down":
                hra.klavesa(hod, True)
            elif typ == "up":
                hra.klavesa(hod, False)
            elif typ == "js":
                hra.js(hod)
            i += 1
        dalsi = min([celkem] + [x[0] for x in osa[i:i + 1]] + [((f // otisky_kazdych) + 1) * otisky_kazdych])
        hra.krok(dalsi - f)
        f = dalsi
        if f % otisky_kazdych == 0:
            vysl.append((f, hra.otisk(koreny)))
    return vysl

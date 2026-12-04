"""Funkční test online multiplayeru bez internetu.

Supabase Realtime (WebSocket) je v testu nahrazen falešným serverem: dvě stránky ve stejném
prohlížeči si zprávy předávají přes BroadcastChannel podle stejného protokolu (phx_join,
phx_reply, broadcast). Host založí hru, klient se připojí kódem, host spustí Morii a pak
Khazad-dûm; kontroluje se, že klient dostává stav hry, host vidí vstupy klienta a nikde
nevznikne chyba. Test běží v reálném čase, není deterministický – hlídá funkčnost, ne přesná čísla.

Použití:  python3 testy/online.py [složka hry]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright

from harness import PRELUDE_JS, REPO, maska_khazad, server

FALESNY_WS = r"""
(()=>{
  class FalesnyWS{
    constructor(url){this.readyState=0;this.topics=new Set();this.bc=new BroadcastChannel('falesny-realtime');
      this.bc.onmessage=e=>{const m=e.data;if(this.readyState===1&&this.topics.has(m.topic)&&this.onmessage)this.onmessage({data:JSON.stringify(m)})};
      setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen()},30)}
    odpoved(m){setTimeout(()=>{if(this.readyState===1&&this.onmessage)this.onmessage({data:JSON.stringify({topic:m.topic,event:'phx_reply',ref:m.ref,payload:{status:'ok',response:{}}})})},10)}
    send(s){const m=JSON.parse(s);
      if(m.event==='phx_join'){this.topics.add(m.topic);this.odpoved(m)}
      else if(m.event==='broadcast')this.bc.postMessage(m);
      else if(m.event==='heartbeat'||m.event==='phx_leave')this.odpoved(m)}
    close(){if(this.readyState===3)return;this.readyState=3;this.bc.close();this.onclose&&this.onclose({})}
    addEventListener(){}removeEventListener(){}
  }
  FalesnyWS.OPEN=1;window.WebSocket=FalesnyWS;
  const f0=window.fetch.bind(window);
  window.fetch=(u,o)=>{const url=String(u&&u.url||u);if(/^https?:/i.test(url)&&!url.startsWith(location.origin))return Promise.reject(new TypeError('test: offline'));return f0(u,o)};
})();
"""


def stranka(ctx, url, chyby, jmeno):
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: chyby.append(jmeno + ": " + str(e)))
    pg.goto(url + "/index.html")
    pg.wait_for_timeout(2500)
    pg.evaluate(PRELUDE_JS)
    return pg


def main():
    koren = sys.argv[1] if len(sys.argv) > 1 else REPO
    chyby, vysl = [], []
    M = maska_khazad()
    with server(koren) as url, sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={"width": 1280, "height": 720})
        ctx.add_init_script(FALESNY_WS)
        for mapa in ("m", "k"):
            A = stranka(ctx, url, chyby, "host")
            B = stranka(ctx, url, chyby, "klient")
            for p in (A, B):
                p.evaluate("(M)=>{T.exMaskSet(M);T.exFlowReset()}", M)
            A.evaluate("()=>{T.acct={nick:'Hostitel',tokeny:0,vylepseni:{}};T.netHost()}")
            A.wait_for_timeout(800)
            kod = A.evaluate("()=>T.NET.code")
            A.evaluate("(m)=>{T.NET.map=m}", mapa)
            B.evaluate("(k)=>{T.acct={nick:'Klient',tokeny:0,vylepseni:{}};T.netJoin(k)}", kod)
            B.wait_for_timeout(2500)
            peers = A.evaluate("()=>T.NET.peers.length")
            A.evaluate("()=>T.hostStart()")
            A.wait_for_timeout(1200)
            if mapa == "m":
                A.evaluate("()=>{try{T.skipVideo()}catch(e){}}")
                B.evaluate("()=>{try{T.skipVideo()}catch(e){}}")
            A.wait_for_timeout(5000 if mapa == "m" else 12000)
            # klient se pohne: host musí vidět pohyb hráče 2
            if mapa == "k":
                p0 = A.evaluate("()=>{const p=T.EX.cur===1?T.EX:T.EX.P[1];return p?[p.x,p.y]:null}")
            else:
                p0 = A.evaluate("()=>{const p=T.PL[1];return p&&p.balrog?[p.balrog.x,p.balrog.y]:null}")
            B.keyboard.down("KeyD")
            B.wait_for_timeout(1500)
            B.keyboard.up("KeyD")
            A.wait_for_timeout(500)
            if mapa == "k":
                p1 = A.evaluate("()=>{const p=T.EX.cur===1?T.EX:T.EX.P[1];return p?[p.x,p.y]:null}")
                hostStav = A.evaluate("()=>[T.EX.on,T.EX.dw.length]")
                klientStav = B.evaluate("()=>[T.EX.on,T.EX.dw.length,T.EX.gst]")
            else:
                p1 = A.evaluate("()=>{const p=T.PL[1];return p&&p.balrog?[p.balrog.x,p.balrog.y]:null}")
                hostStav = A.evaluate("()=>[T.state,T.enemies.length]")
                klientStav = B.evaluate("()=>[T.state,T.enemies.length,T.NET.host]")
            pohyb = bool(p0 and p1 and abs(p1[0] - p0[0]) + abs(p1[1] - p0[1]) > 5)
            vysl.append((mapa, kod, peers, hostStav, klientStav, pohyb))
            print(f"mapa {mapa}: kód {kod}, připojení {peers}, host {hostStav}, klient {klientStav}, pohyb klienta u hosta {pohyb}")
            A.close()
            B.close()
        b.close()
    for c in chyby[:10]:
        print("CHYBA:", c[:400])
    ok = not chyby and all(v[2] >= 1 and v[5] for v in vysl) and \
        vysl[0][4][0] == "play" and vysl[0][4][1] > 0 and vysl[1][4][0] and vysl[1][4][1] > 0
    print("VÝSLEDEK:", "OK" if ok else "CHYBA")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()

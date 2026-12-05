"""Funkční test obrazovky města (bez internetu).

Odpovědi serveru (RPC mesto_stav / mesto_stavet) se podstrčí ze skutečné odpovědi uložené
v testy/data/mesto_stav.json. Ověří se otevření z mapy světa, oba pohledy (obraz / karty), detail budovy,
zpráva o chybě, zavření klávesou Esc a že pod městem nereaguje hra. Snímky obrazovky uloží do /tmp.

Použití:  python3 testy/mesto.py [složka hry]
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright

from harness import PRELUDE_JS, REPO, ZDE, server

STAV = open(os.path.join(ZDE, "data", "mesto_stav.json"), encoding="utf-8").read()


def main():
    koren = sys.argv[1] if len(sys.argv) > 1 else REPO
    chyby, volani = [], []
    with server(koren) as url, sync_playwright() as pw:
        b = pw.chromium.launch()
        vysl = {}
        for jmeno, vp, mobil in (("pc", {"width": 1422, "height": 800}, False), ("mobil", {"width": 390, "height": 844}, True)):
            ctx = b.new_context(viewport=vp, has_touch=mobil, is_mobile=mobil)

            def rpc(route, req):
                fn = req.url.rsplit("/", 1)[1]
                volani.append((fn, req.post_data))
                if fn == "mesto_stavet" or fn == "mesto_cvicit":
                    route.fulfill(status=200, content_type="application/json",
                                  body=json.dumps({"ok": False, "chyba": "fronta_plna"}))
                elif fn == "mesto_zebricek":
                    route.fulfill(status=200, content_type="application/json",
                                  body=json.dumps([{"nick": "Sauron", "body": 33000, "mest": 1},
                                                   {"nick": "zz_mesto_t", "body": 118, "mest": 1}]))
                elif fn == "mesto_stav" or fn == "mesto_vyslat":
                    route.fulfill(status=200, content_type="application/json", body=STAV)
                else:
                    route.abort()

            ctx.route("**/rest/v1/**", lambda r, q: r.abort())
            ctx.route("**/rest/v1/rpc/**", rpc)  # později registrovaná pravidla mají přednost
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: chyby.append(jmeno + ": " + str(e)))
            pg.goto(url + "/index.html")
            pg.wait_for_timeout(2500)
            pg.evaluate(PRELUDE_JS)
            # přihlášený hráč s Durinovým prstenem, otevřít mapu Mlžných hor a kliknout na město
            pg.evaluate("()=>{T.acct={nick:'zz_mesto_t',pin:'1234',tokeny:0,dokoncilK:true};T.worldOpen();T.mapLvl=1}")
            pg.wait_for_timeout(300)
            loc = pg.evaluate("()=>{const L=T.MAPS[1].locs;return [L.findIndex(l=>l.n==='Město Khazad-dûm'),L[1].wip]}")
            pg.evaluate("()=>T.MAPS[1].locs.find(l=>l.n==='Město Khazad-dûm').go()")
            pg.wait_for_timeout(1500)
            vysl[jmeno + "_otevreno"] = pg.evaluate("()=>[T.mestoOpen,!!document.querySelector('#mesto .m-sur'),document.querySelectorAll('#mesto .m-sur').length]")
            prvni = pg.evaluate("()=>document.querySelector('#mesto .m-prepinac').textContent")
            pg.screenshot(path=f"/tmp/mesto_{jmeno}_1.png")
            for i in range(2):
                # v pohledu obraz: klik na budovu otevře detail, Esc ho zavře
                if pg.query_selector("#mesto .m-hot"):
                    pg.click("#mesto .m-hot >> nth=0")
                    pg.wait_for_timeout(400)
                    vysl[jmeno + "_detail"] = bool(pg.query_selector("#mesto .m-detail .m-karta"))
                    pg.screenshot(path=f"/tmp/mesto_{jmeno}_3.png")
                    pg.keyboard.press("Escape")
                    pg.wait_for_timeout(200)
                pg.click("#mesto .m-prepinac")
                pg.wait_for_timeout(600)
                pg.screenshot(path=f"/tmp/mesto_{jmeno}_2.png")
            # zpět v pohledu karty (přepnuto dvakrát → zase výchozí); karty mají tlačítka Vylepšit
            if not pg.query_selector("#mesto .m-stavet"):
                pg.click("#mesto .m-prepinac")
                pg.wait_for_timeout(400)
            pg.click("#mesto .m-stavet >> nth=0")
            pg.wait_for_timeout(800)
            vysl[jmeno + "_zprava"] = pg.evaluate("()=>(document.querySelector('#mesto .m-zprava')||{}).textContent")
            pg.screenshot(path=f"/tmp/mesto_{jmeno}_4.png")
            # záložka Armáda: přehled a výcvik
            pg.click("#mesto .m-nav-tl >> nth=1")
            pg.wait_for_timeout(500)
            vysl[jmeno + "_armada"] = pg.evaluate("()=>[document.querySelectorAll('#mesto .m-arm-j').length,document.querySelectorAll('#mesto .m-jed').length,document.querySelectorAll('#mesto [data-vycvik]').length,(document.querySelector('#mesto [data-armada=skret]')||{}).textContent]")
            pg.screenshot(path=f"/tmp/mesto_{jmeno}_5.png", full_page=False)
            pg.click("#mesto .m-pocet .m-tl >> nth=2")  # tlačítko 10
            pg.click("#mesto .m-jed .m-stavet >> nth=0")
            pg.wait_for_timeout(600)
            vysl[jmeno + "_cvicit"] = [v[1] for v in volani if v[0] == "mesto_cvicit"][-1:]
            # záložka Žebříček
            pg.click("#mesto .m-nav-tl >> nth=3")
            pg.wait_for_timeout(600)
            vysl[jmeno + "_zebricek"] = pg.evaluate("()=>[...document.querySelectorAll('#mesto .m-zeb-t td')].map(t=>t.textContent).join('|')")
            pg.screenshot(path=f"/tmp/mesto_{jmeno}_6.png")
            # záložka Středozem: mapa krajů, výběr kraje, vyslání výpravy, město s bossem
            pg.click("#mesto .m-nav-tl >> nth=2")
            pg.wait_for_timeout(800)
            vysl[jmeno + "_sz_kraje"] = pg.evaluate("()=>[document.querySelectorAll('#mesto .m-kraj').length,document.querySelectorAll('#mesto .m-sz-mesto').length]")
            vysl[jmeno + "_sz_vypravy"] = pg.evaluate("()=>[...document.querySelectorAll('#mesto .m-sz-v b')].map(e=>e.textContent).join('|')+' '+(document.querySelector('#mesto [data-odpocet]')||{}).textContent")
            pg.screenshot(path=f"/tmp/mesto_{jmeno}_7.png")
            pg.evaluate("()=>document.querySelector('#mesto .m-kraj[data-kraj=eriador]').dispatchEvent(new MouseEvent('click',{bubbles:true}))")
            pg.wait_for_timeout(400)
            pg.fill("#mesto .m-sz-jed input >> nth=0", "10")
            pg.wait_for_timeout(200)
            vysl[jmeno + "_sz_odhad"] = pg.evaluate("()=>[...document.querySelectorAll('#mesto .m-sz-souhrn p')].map(e=>e.textContent).join(' | ')")
            pg.screenshot(path=f"/tmp/mesto_{jmeno}_8.png", full_page=True)
            pg.click("#mesto .m-vyslat")
            pg.wait_for_timeout(800)
            vysl[jmeno + "_sz_zprava"] = pg.evaluate("()=>(document.querySelector('#mesto .m-zprava')||{}).textContent")
            pg.evaluate("()=>document.querySelector('#mesto .m-sz-mesto[data-mesto=minas_tirith]').dispatchEvent(new MouseEvent('click',{bubbles:true}))")
            pg.wait_for_timeout(300)
            vysl[jmeno + "_sz_mesto"] = pg.evaluate("()=>(document.querySelector('#mesto .m-sz-mesto-p h3')||{}).textContent")
            pg.click("#mesto .m-nav-tl >> nth=0")
            pg.wait_for_timeout(300)
            vysl[jmeno + "_body"] = pg.evaluate("()=>[(document.querySelector('#mesto .m-body')||{}).textContent,(document.querySelector('#mesto .m-body-b')||{}).textContent]")
            # klávesy nesmí ovládat hru pod městem
            st0 = pg.evaluate("()=>[T.state,T.mapOpen]")
            pg.keyboard.press("Enter")
            pg.wait_for_timeout(300)
            st1 = pg.evaluate("()=>[T.state,T.mapOpen]")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(300)
            vysl[jmeno + "_zavreno"] = pg.evaluate("()=>[T.mestoOpen,document.getElementById('mesto').hidden]")
            vysl[jmeno + "_hra_v_klidu"] = st0 == st1
            vysl[jmeno + "_prvni_pohled"] = prvni
            vysl[jmeno + "_mapa"] = loc
            ctx.close()
        b.close()
    for k, v in vysl.items():
        print(k, v)
    for c in chyby:
        print("CHYBA:", c[:300])
    print("RPC volání:", [v[0] for v in volani])
    ok = (not chyby and vysl["pc_otevreno"][0] and vysl["mobil_otevreno"][0] and vysl["pc_otevreno"][2] == 8
          and vysl.get("pc_detail") and "plná" in (vysl["pc_zprava"] or "") and vysl["pc_zavreno"] == [False, True]
          and vysl["pc_hra_v_klidu"] and vysl["mobil_hra_v_klidu"] and "Sauron" in vysl["pc_zebricek"]
          and "118" in (vysl["pc_body"][0] or "") and vysl["pc_sz_kraje"] == [9, 8]
          and "Výprava vyrazila: Eriador" in (vysl["pc_sz_zprava"] or "") and vysl["mobil_sz_mesto"] == "Minas Tirith"
          and any('"p_jednotky":{"skret":10}' in (d or "").replace(" ", "") for f, d in volani if f == "mesto_vyslat"))
    print("VÝSLEDEK:", "OK" if ok else "CHYBA")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()

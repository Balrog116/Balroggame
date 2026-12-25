/* Herní smyčka: měření výkonu, úsporný režim, volání update/draw každý snímek. */
import { drawInv } from '../ucet/inventar-kresba.js';
import { drawNavrh } from '../ucet/inventar-navrh.js';
import { drawLevely } from './levely.js';
import { S } from './stav.js';
import { ED, edUI } from '../khazad/editor.js';
import { exStep } from '../khazad/krok.js';
import { drawEx } from '../khazad/kresleni.js';
import { EX } from '../khazad/svet.js';
import { update } from '../moria/hra.js';
import { draw } from '../moria/kresleni.js';
import { stepDying } from '../moria/kresleni-postavy.js';
import { drawNet } from '../sit/lobby.js';
import { drawLoc, locPoll } from '../sit/lokalni.js';
import { guestStep, netTick } from '../sit/moria-sit.js';
import { LB, drawLb } from '../sit/seznam-her.js';
import { NET } from '../sit/sit.js';
import { drawShop } from '../ucet/obchod.js';
import { drawSkin } from '../ucet/skiny.js';
import { drawBoard } from '../ucet/zebricek.js';
import { LOC } from './hraci.js';
import { drawMap } from './mapa-sveta.js';
import { drawMapFade } from '../moria/prolog.js';
import { drawSet } from './menu.js';
import { SET } from './nastaveni.js';
import { fitFS } from './obrazovka.js';
import { drawMenuBtn, drawPause } from './pauza.js';
import { vrZapnuto } from './vr.js';
import { RC, RS, W, ctx, cv, setRC, vOff, virt } from './platno.js';
import { PV } from './pv.js';
import { pollPad } from './vstup.js';
import { menuTik } from './zvuk.js';
import { varuj } from './util.js';
import { zpetTik } from './zpet.js';
import { drzDisplej } from './telefon.js';
import { jeDotyk, preskocSnimek, zamek30 } from './snimky.js';
import { DIAG, RAF, rafTik } from './diag.js';
import { instalTik } from './offline.js';

let vmenuCls = false,
  last = performance.now(),
  inPlayCls = false,
  ovlCls = false;
let mtk = '';
// zvuk při přejetí výběru v menu (stejný jako zabití skřeta)
function menuTick() {
  let k = '';
  if (S.mapOpen) k = 'm' + S.mapLvl + ':' + S.mapSelL[S.mapLvl];
  else if (S.shopOpen) k = 's' + S.ssel;
  else if (S.setOpen) k = 'e' + S.setMode + ':' + S.setSel;
  else if (S.boardOpen && !S.boardMap) k = 'b' + S.bsel;
  else if (S.skinOpen) k = 'k' + S.skinSel;
  else if (LB.open) k = 'l' + LB.sel;
  else if (
    S.state === 'title' &&
    S.launched &&
    !EX.on &&
    !S.helpOpen &&
    !S.nickOpen &&
    !LOC.stage &&
    !NET.stage
  )
    k = 't' + S.msel;
  if (k && mtk && k !== mtk && k[0] === mtk[0]) {
    try {
      menuTik();
    } catch (e) {
      varuj('zaklad/smycka', e);
    }
  }
  mtk = k;
}
// ---- automatický úsporný režim: když snímky trvají déle než ~20 ms, ubere drahé efekty; při zrychlení je vrátí ----
S.LQ = false;
S.KF = 0;
let pfA = 16,
  pfHi = 0,
  pfLo = 0,
  pfN = 0; // kolikrát se automaticky zapnul
function perfTick(ms) {
  // Nastavení → Grafika: úsporná / plná vynutí režim, automaticky ho řídí délka snímků
  if (SET.gr) {
    S.LQ = SET.gr === 1; // nízká = úsporné efekty a menší plátno; střední a vysoká = plné efekty
    return;
  }
  if (!(ms > 0 && ms < 250)) return;
  pfA += (ms - pfA) * 0.08;
  if (!S.LQ) {
    // zapnout až po 1,5 s pomalých snímků (krátké zaseknutí při načítání obrázků ho nezapne); po 3 zapnutích zůstane
    if (pfA > 22) {
      if ((pfHi += ms) > 1500) {
        S.LQ = true;
        pfLo = 0;
        pfN++;
      }
    } else pfHi = Math.max(0, pfHi - ms);
  } else if (pfN < 3) {
    // zpět, když 6 s běží plných 60 snímků/s (16,7 ms + rezerva); dřív se čekalo na < 11 ms, což 60Hz displej
    // (iPhone) nikdy nesplní – jednou zapnutý režim tak zůstal napořád. Každé přepnutí mění rozlišení plátna
    // (škubnutí), proto dlouhé okno a nejvýš 3 zapnutí.
    if (pfA < 17.5) {
      if ((pfLo += ms) > 6000) {
        S.LQ = false;
        pfHi = 0;
      }
    } else pfLo = 0;
  }
}
/* Telefon na výšku: čtvercové plátno 1:1 v Khazad-dûmu (větší výřez mapy), v menu a na mapách; jinde 16:9 */
let SQAR = 0,
  safeT = 0,
  rcDispl = 9; // měřítko plátna podle displeje (telefon), 9 = bez omezení
S.safeTop = 0;
const mqPort = matchMedia('(pointer:coarse) and (orientation:portrait)');
// výška plátna menu na telefonu na výšku: poměr skutečné obrazovky (typicky 9:16 až 9:20), zaokrouhleno, ať se plátno nepřealokovává při každé změně lišty
function vyskaMenu() {
  const r = Math.max(1.6, Math.min(2.3, innerHeight / Math.max(1, innerWidth)));
  return Math.round((W * r) / 10) * 10;
}
function syncAR() {
  const por = mqPort.matches,
    menu = por && !S.ereborOpen && !EX.on && (S.mapOpen || S.state === 'title' || S.uvodBezi),
    // hra (Moria, Khazad-dûm) na výšku: pruh ukazatelů + mapa 3:4 (zaklad/pv.js); online Moria zůstává 16:9 (stejný svět pro všechny)
    pv = por && !menu && !S.ereborOpen && (EX.on || (S.state !== 'title' && !NET.on));
  S.sqUI = menu;
  if (!(safeT++ % 30)) {
    // telefon: plátno nemá mít víc pixelů, než kolik jich displej ukáže (šířka na stránce × devicePixelRatio)
    if (jeDotyk) {
      const cw = cv.getBoundingClientRect().width;
      rcDispl = cw > 50 ? Math.ceil(((cw * (devicePixelRatio || 1)) / W) * 20) / 20 : 9;
    }
    const q = getComputedStyle(document.getElementById('safe'));
    S.safeBot = ((parseFloat(q.paddingBottom) || 0) * W) / Math.max(1, innerWidth);
    S.safeTop = ((parseFloat(q.paddingTop) || 0) * W) / Math.max(1, innerWidth); // výřez / hodiny nahoře, v jednotkách plátna
  }
  // menu a úvod zabírají celou obrazovku 9:16; prvky navržené pro 16:9 (výška 800) se kreslí do pásu uprostřed (virt)
  // užší okna (Levely, žebříček, obchod, skiny, nastavení) zvětšit o 45 % – na telefonu na výšku čitelnější písmo
  // a větší plochy pro prst; inventář, nápověda a okna sítě jsou přes celou šířku, ty zůstávají
  const siroke = S.invOpen || S.skinOpen || S.helpOpen || NET.stage || LOC.stage || LB.open,
    uzke = S.shopOpen || S.lvlOpen || S.setOpen || S.boardOpen; // skiny mají Zpět u levého okraje – bez zvětšení
  S.vk = !S.sqUI || S.state !== 'title' || S.mapOpen || siroke ? 1 : uzke ? 1.45 : S.launched ? Math.min(2.9, (vyskaMenu() - 100) / 730) : 1.7;
  const H = pv && EX.on ? PV.mapH : menu ? vyskaMenu() : 800, // výška světa hry (Moria zůstává 800, Khazad ji má celou)
    CH = pv ? PV.mapH : H,
    oy = pv ? PV.strip : 0;
  document.body.classList.toggle('v916', menu);
  document.body.classList.toggle('pv', pv);
  PV.on = pv;
  // úsporný režim (pomalé snímky nebo Kvalita: nízká) na telefonu: plátno o 20 % menší v každém směru (−36 % pixelů)
  const rc = vrZapnuto() ? (SET.vrq === 0 ? RS * 0.55 : RS * 0.8) : Math.min(pv ? PV.rc : RS, rcDispl) * (S.LQ && jeDotyk ? 0.8 : 1); // ve VR vždy plné rozlišení (ať se ostrost za hry nemění)
  if (H + CH + oy + rc * 1e5 === SQAR) return;
  SQAR = H + CH + oy + rc * 1e5;
  setRC(rc);
  cv.width = Math.round(W * rc);
  S.H = H;
  S.CH = CH;
  S.oy = oy;
  cv.height = Math.round((CH + oy) * rc);
  try {
    fitFS();
  } catch (e) {
    varuj('zaklad/smycka', e);
  }
}
/* Start hry: celá černá obrazovka, dokud se nenačte úvodní obrazovka a nepostaví rozvržení; pak se za 1 s plynule rozsvítí */
let snimku = 0,
  cernaPryc = false;
const cernaStart = performance.now();
function cernaTik(now) {
  if (cernaPryc) return;
  snimku++;
  const el = document.getElementById('cerna');
  if (!el) {
    cernaPryc = true;
    return;
  }
  const doba = now - cernaStart;
  if ((S.uvodObr && snimku > 8 && doba > 350) || doba > 1400 || now > 2300) {
    cernaPryc = true;
    S.tPrvni = Math.round(now); // čas od otevření stránky do první viditelné obrazovky (ms; ukazuje ho FPS)
    el.style.pointerEvents = 'none';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 1100);
  }
}
const SNI = { posl: 0 };
export function loop(now) {
  // telefon: na 120Hz displeji ve hře nejvýš ~60–90 snímků/s, v menu 30 (baterie); logika jede podle času (dt)
  rafTik(now);
  const vMenu = S.state === 'title' && !EX.on && !S.ereborOpen && !S.paused;
  // Inventář: Balrog dýchá a hýbe se – na 30 snímcích/s vypadal sekaně, kreslí se jako hra
  if (preskocSnimek(SNI, now, vMenu && !S.invOpen)) {
    requestAnimationFrame(loop);
    return;
  }
  if (DIAG.has('nic')) {
    // diagnostika: nic nekreslit – ukáže, kolik snímků zvládne prohlížeč sám (bez kreslení hry)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#8f8';
    ctx.font = '40px monospace';
    ctx.fillText('rAF ' + Math.round(RAF.hz) + ' Hz (diag=nic)', 40, cv.height / 2);
    requestAnimationFrame(loop);
    return;
  }
  // město (Stíny Středozemě) a Úkoly jsou neprůhledná HTML vrstva přes celou obrazovku – plátno pod ním nekreslit (baterie)
  if ((S.mestoOpen || S.ukolyOpen) && vMenu) {
    last = now;
    zpetTik();
    requestAnimationFrame(loop);
    return;
  }
  syncAR();
  cernaTik(now);
  S.FSB = 4;
  menuTick();
  ctx.setTransform(RC, 0, 0, RC, 0, S.oy * RC); // na výšku: hra pod pruhem ukazatelů (zaklad/pv.js)
  if (S.oy) {
    ctx.fillStyle = '#0a0503';
    ctx.fillRect(0, -S.oy, W, S.oy); // pruh ukazatelů (vykreslí ho HUD hry)
  }
  const t0 = performance.now(),
    rawMs = now - last,
    dt = Math.min(2.5, rawMs / 16.667);
  last = now;
  S.KF = 0;
  if (!(vMenu && jeDotyk)) perfTick(rawMs); // v menu je na telefonu záměrně 30 snímků/s – neměřit
  pollPad();
  locPoll();
  if (S.boardPending && (S.state === 'over' || S.state === 'win')) {
    S.boardPending = false;
    S.boardOpen = true;
    S.boardMap = 'moria';
    S.boardDirect = true;
  }
  const ip = S.state === 'play' || S.paused || EX.on || S.ereborOpen; // Erebor: joystick a tlačítka
  // v menu a na úvodní obrazovce jen zvuk (pauza je jen ve hře)
  const vmenu = S.state === 'title' && !EX.on && !S.ereborOpen && !S.paused;
  if (vmenu !== vmenuCls) {
    vmenuCls = vmenu;
    document.body.classList.toggle('vmenu', vmenu);
  }
  if (ip !== inPlayCls) {
    inPlayCls = ip;
    document.body.classList.toggle('inplay', ip);
  }
  // joystick a tlačítka schopností jen při skutečném hraní: ne v menu, na konci kola, při načítání ani nad nabídkou
  const okno =
    S.boardOpen || S.helpOpen || S.setOpen || S.invOpen || S.shopOpen || S.nickOpen || S.skinOpen || S.mapOpen ||
    S.lvlOpen || S.navrhOpen || S.mestoOpen || S.ukolyOpen;
  const ovl =
    !okno &&
    !S.paused &&
    (S.ereborOpen ? !!S.ereborHraje : S.state === 'play' || (EX.on && !EX.dead && !EX.win));
  zpetTik();
  instalTik();
  if (ovl !== ovlCls) {
    ovlCls = ovl;
    document.body.classList.toggle('ovl', ovl);
    drzDisplej(ovl);
  }
  // Erebor má vlastní smyčku a plátno: hlavní hra pod ním nic nepočítá ani nekreslí (jinak by na telefonu
  // brzdila a každý snímek by vynulovala joystick)
  if (S.ereborOpen) {
    requestAnimationFrame(loop);
    return;
  }
  if (NET.on && !NET.host) guestStep(dt);
  else if (S.paused) {
  } else if (EX.on) {
    S.animT += dt;
    exStep(dt);
  } else if (S.hitStop > 0) S.hitStop -= dt;
  else {
    S.animT += dt;
    update(dt);
    stepDying(dt);
  }
  if (NET.on) netTick(dt);
  // Inventář zakryje celé plátno neprůhledně – menu pod ním (pozadí, oheň, záře) nekreslit
  if (!(S.invOpen && S.state === 'title' && !EX.on)) draw();
  // okna nad menu: na čtvercovém plátně ztmavit pás nad a pod oknem, samotné okno kreslit do pásu 16:9
  if (
    vOff() &&
    (S.shopOpen ||
      S.invOpen ||
      S.lvlOpen ||
      S.setOpen ||
      S.skinOpen ||
      S.boardOpen ||
      (S.helpOpen && !S.sqUI) ||
      NET.stage ||
      LOC.stage ||
      LB.open)
  ) {
    ctx.fillStyle = 'rgba(8,4,2,.8)';
    ctx.fillRect(0, 0, W, vOff());
    ctx.fillRect(0, S.CH - vOff(), W, vOff());
  }
  virt(() => {
    drawMenuBtn();
    drawPause();
    drawBoard();
    drawShop();
    drawSet();
    drawSkin();
    drawInv();
    drawNavrh();
    drawLevely();
  }, S.vk);
  drawMap();
  drawMapFade();
  drawEx();
  if (ED.on) edUI();
  if (EX.on && !ED.on) {
    drawPause();
    if (S.boardOpen) virt(drawBoard); // žebříček z pauzy kola Khazad-dûm leží nad hrou
  }
  virt(() => {
    drawNet();
    drawLoc();
    drawLb();
  });
  if (SET.fps) {
    S.fpsV += (1000 / Math.max(1, rawMs) - S.fpsV) * 0.05; // ze skutečného intervalu (dt je omezené na 2,5 → dřív min. 24 FPS)
    S.jsMs = (S.jsMs || 0) + (performance.now() - t0 - (S.jsMs || 0)) * 0.05; // čas JavaScriptu za snímek (bez GPU)
    ctx.save();
    ctx.font = '16px monospace';
    ctx.fillStyle = '#8f8';
    ctx.textAlign = 'right';
    ctx.fillText(
      Math.round(S.fpsV) + ' FPS · rAF ' + Math.round(RAF.hz) + ' · JS ' + S.jsMs.toFixed(1) + ' ms' + (zamek30(SNI, now) ? '  · stálých 30' : '') + (S.LQ ? '  · nižší kvalita (auto)' : '') + (S.tPrvni ? '  · start ' + S.tPrvni + ' ms' : ''),
      W - 10,
      S.H - 8
    );
    ctx.restore();
  }
  requestAnimationFrame(loop);
}

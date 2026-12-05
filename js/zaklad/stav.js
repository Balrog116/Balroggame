/* Sdílený stav hry.
 *
 * Proměnné, které čte nebo mění víc systémů, jsou vlastnosti objektu S (místo globálních proměnných).
 * Každá vlastnost se nastavuje (inicializuje) v jednom modulu – přehled níže. Nová sdílená proměnná:
 * přidej `S.jmeno = výchozí hodnota;` do modulu, kterému patří, a dopiš ji sem.
 *
 * khazad/cesty.js: EXFC, EXFM, EXSM
 * khazad/khazad.js: EXWT
 * khazad/loziska.js: EXDF
 * khazad/mapa.js: EXM
 * khazad/svet.js: EXZ, VH, VW
 * mesto/mesto.js: mestoOpen
 * moria/coop.js: TF, teamCD, tfT
 * moria/hra.js: ENDL, FCD, animT, balrog, bannerT, bannerW, best, bolts, boom, boomT, bvx, bvy, combo, comboPulse,
 *     dashCD, dashT, dashV, done, doneT, down, dying, endT, enemies, fireCD, fireHeld, fires, flame, g,
 *     gainLife, ghosts, hitStop, hurtFlash, introT, invuln, keys, kills, lastTap, lives, parts, pops,
 *     score, shake, shownScore, spawnClk,
 *     spawnLog, state, stateT, target, trollSeen, wave
 * moria/kresleni.js: exPend
 * moria/prolog.js: launched, mapFadeT, proDone, proFaze, proKonecT, proSeen, proT0, proVoice
 * moria/schopnosti.js: FL, KFD, SHR_T, WHIP_T, kK, kS, kT, shrinkCD, shrinkT, whipCD, whipT
 * ucet/obchod.js: UP, shopMsg, shopOpen, ssel
 * ucet/skiny.js: newSkin, skinOpen, skinSel
 * ucet/ucet.js: acct, board, boardDirect, boardFor, boardMap, boardMsg, boardOpen, bsel, helpOpen, msel, nick,
 *     nickOpen, tokMsg
 * ucet/zebricek.js: boardPending
 * zaklad/grafika.js: FSB
 * zaklad/hraci.js: COL, NP, comboT, coop, curP, deadT, gone, mSkin, out, subd
 * zaklad/hudba.js: curM, fpsV, paused, pc, psel
 * zaklad/mapa-sveta.js: mapLvl, mapOpen, mapSelL
 * zaklad/menu.js: helpPage, logoFadeT, setMode, setOpen, setSel
 * zaklad/porovnani-zvuku.js: zvukyOpen
 * zaklad/platno.js: H
 * zaklad/smycka.js: KF, LQ
 * zaklad/video.js: vDone
 * zaklad/vstup.js: joyX, joyY, padHeldFire, padRef
 * zaklad/zvuk.js: AC, mSrc, mstep, muted
 */
export const S = { __stav: true };

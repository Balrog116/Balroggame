/* Stínová mapa hlavního světla místa. Stavby a krajina se do ní kreslí jen občas (když Balrog ujde pár metrů), Balrog a nepřátelé každý snímek
   přes kopii: na telefonu to stojí jedno zkopírování a pár modelů. Jak stín číst, je v povrch.js (STINY). */
import { STIN } from './povrch.js';
import { nizka, pulka } from './vykon.js';

const HLOUBKA = 90, // m dopředu a dozadu podél světla
  JASNO = [1.32, 0.95], // [slunce, okolí] proti kreslení bez stínů
  JASNO_UVNITR = [1.25, 0.88],
  BEZ_STINU = [1, 1],
  POSUN = 4; // m, o kolik se Balrog musí hnout, aby se stavby nakreslily znovu

export function noveStiny(gl) {
  let vel = 0,
    dosah = 34,
    stoji = null, // mapa jen se stavbami
    vse = null,
    kde = null; // pro co je mapa staveb nakreslená: { m, x, y, z }
  const M = new Float32Array(16), // místo → mapa
    MB = new Float32Array(16), // totéž pro Balroga a nepřátele (jejich výška se počítá od podlahy pod Balrogem)
    P = new Float32Array(4);
  const mapa = n => {
    const t = gl.createTexture(),
      f = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0 + STIN);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    for (const [k, h] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    return { t, f };
  };
  const priprav = n => {
    for (const q of [stoji, vse])
      if (q) {
        gl.deleteTexture(q.t);
        gl.deleteFramebuffer(q.f);
      }
    vel = n;
    dosah = n > 1024 ? 34 : 25;
    stoji = mapa(n);
    vse = mapa(n);
    kde = null;
  };
  priprav(1);
  const matice = (l, x, y, z) => {
    // osy mapy: a, b kolmo na světlo; střed zaokrouhlený na celé body, ať se kraje stínů nechvějí
    const d = Math.hypot(l[0], l[2]) || 1e-4,
      a = [l[2] / d, 0, -l[0] / d],
      b = [l[1] * a[2] - l[2] * a[1], l[2] * a[0] - l[0] * a[2], l[0] * a[1] - l[1] * a[0]],
      krok = (2 * dosah) / vel,
      na = o => -Math.round((o[0] * x + o[1] * y + o[2] * z) / krok) * krok;
    for (let i = 0; i < 3; i++) {
      M[i * 4] = a[i] / dosah;
      M[i * 4 + 1] = b[i] / dosah;
      M[i * 4 + 2] = -l[i] / HLOUBKA;
      M[i * 4 + 3] = 0;
    }
    M[12] = na(a) / dosah;
    M[13] = na(b) / dosah;
    M[14] = (l[0] * x + l[1] * y + l[2] * z) / HLOUBKA;
    M[15] = 1;
  };
  return {
    M,
    MB,
    P,
    /* m = místo (misto.js postav), W = jeho vzhled, [x, y, z] = Balrog v místě, stavby(M, strop) a zivi(MB) kreslí do mapy */
    krok(m, W, [x, y, z], zapnuto, okno, stavby, zivi) {
      P[1] = 0;
      if (!zapnuto || nizka() || W.pad) return;
      const n = pulka() ? 1024 : 2048;
      if (n !== vel) priprav(n);
      const kam = gl.getParameter(gl.FRAMEBUFFER_BINDING), // ve VR brýlích to není obrazovka
        orez = gl.isEnabled(gl.SCISSOR_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, n, n);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.6, 3);
      if (!kde || kde.m !== m || Math.hypot(kde.x - x, kde.z - z) > POSUN || Math.abs(kde.y - y) > 1.2) {
        kde = { m, x, y, z };
        matice(W.smerN, x, y + 1, z);
        gl.bindFramebuffer(gl.FRAMEBUFFER, stoji.f);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        stavby(M, dosah, W.venku ? 1e4 : y + 6.5); // v síních by strop a vršky stěn zastínily všechno
      }
      MB.set(M);
      for (let i = 0; i < 3; i++) MB[12 + i] += M[4 + i] * y;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, stoji.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, vse.f);
      gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, vse.f);
      zivi(MB);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, kam);
      if (orez) gl.enable(gl.SCISSOR_TEST);
      gl.viewport(...okno);
      gl.activeTexture(gl.TEXTURE0 + STIN);
      gl.bindTexture(gl.TEXTURE_2D, vse.t);
      gl.activeTexture(gl.TEXTURE0);
      P[0] = pulka() ? 0 : 1;
      P[1] = W.stin ?? (W.venku ? 0.88 : 0.72);
      P[2] = dosah;
      P[3] = 1.5 / n;
    },
    zapomen: () => (kde = null),
    sila: W => (P[1] ? (W.venku ? JASNO : JASNO_UVNITR) : BEZ_STINU),
    uniformy(u, zive) {
      gl.uniform1i(u.uStin, STIN);
      gl.uniformMatrix4fv(u.uStinM, false, zive ? MB : M);
      gl.uniform4fv(u.uStinP, P);
    }
  };
}

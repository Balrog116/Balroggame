/* Žhavá stopa za čepelí při ráně mečem (2). Pás mezi špičkou a půlkou čepele z několika posledních snímků; mezi snímky se poloha
   dopočítá otáčením kolem ramene, takže je oblouk hladký i při 30 fps. Dvě volání kreslení, jen během rány. */
import { barvaOhne } from './barva-ohne.js';
import { program } from './model.js';

const MISTA = 40, // bodů pásu nejvíc
  ZIVOT = 0.2; // s, za jak dlouho kousek stopy zhasne
const V = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec2 aS; uniform mat4 uPV; out vec2 vS;
void main(){ vS=aS; gl_Position=uPV*vec4(aP,1.); }`;
const F = `#version 300 es
precision highp float;
in vec2 vS; out vec4 ven; uniform vec3 uBarva; uniform float uSila;
void main(){ // vS.x: 0 = půlka čepele, 1 = špička; vS.y: 1 = právě teď, 0 = zhaslo
  float ostri=smoothstep(.55,.95,vS.x)*smoothstep(1.,.985,vS.x), a=uSila*vS.y*(.30*vS.x*vS.x+ostri);
  ven=vec4(mix(uBarva,vec3(1.,.90,.66),ostri*vS.y)*a,a*.25);
}`;
const ZAR = [1, 0.34, 0.07];

export function novaStopa(gl, M) {
  const { p, u } = program(gl, V, F),
    vao = gl.createVertexArray(),
    buf = gl.createBuffer(),
    data = new Float32Array(MISTA * 10),
    mec = M.casti.find(c => c.jmeno === 'Mec'),
    // body stopy: x, y, z špičky, x, y, z půlky čepele, čas
    pruh = Array.from({ length: MISTA }, () => new Float32Array(7)),
    ted = new Float32Array(9), // rameno, špička, půlka
    pred = new Float32Array(9);
  let spicka = [0, 0, 0],
    delka = 0;
  for (let i = 0; i < mec.misto.length; i += 3) {
    const l = Math.hypot(mec.misto[i], mec.misto[i + 1], mec.misto[i + 2]);
    if (l > delka) {
      delka = l;
      spicka = [mec.misto[i], mec.misto[i + 1], mec.misto[i + 2]];
    }
  }
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);
  let n = 0, // kolik bodů pruhu je použito
    sek = false,
    cas = 0;
  const doSveta = (kde, m, b, kam) => {
    const x = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12],
      y = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13],
      z = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14];
    for (let i = 0; i < 3; i++) ted[kam + i] = kde[i] * x + kde[4 + i] * y + kde[8 + i] * z + kde[12 + i];
  };
  const pul = [spicka[0] * 0.42, spicka[1] * 0.42, spicka[2] * 0.42],
    nula = [0, 0, 0];
  // bod mezi minulým a tímhle snímkem: směr od ramene se otočí, délka se prolne
  function mezi(t, od, ven, kam) {
    let la = 0,
      lb = 0,
      d = 0;
    for (let i = 0; i < 3; i++) {
      const a = pred[od + i] - pred[i],
        b = ted[od + i] - ted[i];
      la += a * a;
      lb += b * b;
      d += a * b;
    }
    la = Math.sqrt(la) || 1;
    lb = Math.sqrt(lb) || 1;
    const w = Math.acos(Math.max(-1, Math.min(1, d / la / lb))),
      s = Math.sin(w),
      fa = s < 0.01 ? 1 - t : Math.sin((1 - t) * w) / s,
      fb = s < 0.01 ? t : Math.sin(t * w) / s,
      l = la + (lb - la) * t;
    for (let i = 0; i < 3; i++) ven[kam + i] = pred[i] + (ted[i] - pred[i]) * t + (((pred[od + i] - pred[i]) / la) * fa + ((ted[od + i] - ted[i]) / lb) * fb) * l;
  }
  return {
    // seka = čepel je zrovna v pohybu rány; volat až po spočítání pózy
    krok(P, kde, dt, seka) {
      cas += dt;
      while (n && cas - pruh[0][6] > ZIVOT) {
        pruh.push(pruh.shift());
        n--;
      }
      if (!seka) {
        sek = false;
        return;
      }
      if (dt <= 0) return;
      doSveta(kde, P.svet[M.pazeMec], nula, 0);
      doSveta(kde, P.svet[mec.uzel], spicka, 3);
      doSveta(kde, P.svet[mec.uzel], pul, 6);
      if (!sek) n = 0;
      else {
        const DILU = 8;
        for (let i = 1; i <= DILU; i++) {
          if (n === MISTA) pruh.push(pruh.shift());
          else n++;
          const b = pruh[n - 1];
          mezi(i / DILU, 3, b, 0);
          mezi(i / DILU, 6, b, 3);
          b[6] = cas - dt * (1 - i / DILU);
        }
      }
      sek = true;
      pred.set(ted);
    },
    kresli(kam, barva) {
      if (n < 2) return;
      for (let i = 0; i < n; i++) {
        const b = pruh[i],
          s = Math.max(0, 1 - (cas - b[6]) / ZIVOT);
        for (let j = 0; j < 2; j++) {
          const o = i * 10 + j * 5;
          data[o] = b[j * 3];
          data[o + 1] = b[j * 3 + 1];
          data[o + 2] = b[j * 3 + 2];
          data[o + 3] = 1 - j;
          data[o + 4] = s;
        }
      }
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.uPV, false, kam.PV);
      gl.uniform3fv(u.uBarva, barva || barvaOhne(ZAR));
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 10);
      // Balroga má hráč zezadu a sek jde před ním: stopa slaběji prosvítá i přes jeho tělo a kouř
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1f(u.uSila, 0.55);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1f(u.uSila, 0.5);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
      gl.bindVertexArray(null);
      gl.depthMask(true);
    }
  };
}

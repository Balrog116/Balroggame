/* Joystick na dotyku: palec nemusí trefit kroužek, stačí sáhnout do volného místa v dolním rohu a joystick se přesune pod prst.
   Výsledek je v S.joyX a S.joyY. Tlačítka schopností obsluhuje hra.js. */
import { SET } from './nastaveni.js';
import { DOTYK, S } from './stav.js';

if (DOTYK) {
  const joy = document.getElementById('joy'),
    knof = document.getElementById('joyk');
  let id = null;
  const pohyb = e => {
    const r = joy.getBoundingClientRect(),
      R = (r.width / 2) * 0.78,
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2,
      m = Math.hypot(dx, dy) || 1,
      d = Math.min(1, m / R);
    knof.style.transform = `translate(${(dx / m) * d * R}px,${(dy / m) * d * R}px)`;
    const s = d < 0.18 ? 0 : (d - 0.18) / 0.82; // malý pohyb prstu nic nedělá
    S.joyX = (dx / m) * s;
    S.joyY = (dy / m) * s;
  };
  const pust = () => {
    id = null;
    S.joyX = S.joyY = 0;
    knof.style.transform = joy.style.transform = '';
  };
  const zona = (x, y) => (SET.levak ? innerWidth - x : x) < innerWidth * 0.5 && y > innerHeight * (innerHeight > innerWidth ? 0.55 : 0.4);
  addEventListener(
    'pointerdown',
    e => {
      if (id !== null || !document.body.classList.contains('hraje')) return;
      const naJoy = e.target.closest && e.target.closest('#joy');
      if (!naJoy && ((e.target.closest && e.target.closest('button')) || !zona(e.clientX, e.clientY))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!naJoy) {
        const r = joy.getBoundingClientRect();
        joy.style.transform = `translate(${e.clientX - r.left - r.width / 2}px,${e.clientY - r.top - r.height / 2}px)`;
      }
      id = e.pointerId;
      pohyb(e);
    },
    true
  );
  addEventListener('pointermove', e => e.pointerId === id && (document.body.classList.contains('hraje') ? pohyb(e) : pust()), true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => e.pointerId === id && pust(), true);
  addEventListener('blur', pust);
}

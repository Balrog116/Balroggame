/* Barva Balrogova ohně: běžná žhavá, modrá (za svržení Gandalfa Šedého), nebo bílá (druhý konec); P.modry = 0 1 2. Shadery Balroga a jeho světla vloží OHEN_GLSL
   a svou barvu pošlou přes ohniva(); modrost jim před kreslením dá nastavOhen(). */
export const OHEN_GLSL = 'uniform float uModry; vec3 ohniva(vec3 c){ if(uModry>1.5) return vec3(1.,.86,.60)*max(c.r,max(c.g,c.b))*.78; return mix(c,vec3(c.b*.55+c.g*.16,c.g*.55+c.r*.17,c.r*1.12+c.b*.4),uModry); }';
let modra = 0;
export const obarviOhen = n => (modra = n);
export const nastavOhen = (gl, u) => gl.uniform1f(u.uModry, modra);
export const barvaOhne = b => (modra === 2 ? [1, 0.86, 0.6].map(q => q * Math.max(...b) * 0.78) : modra ? [b[2] * 0.55 + b[1] * 0.16, b[1] * 0.55 + b[0] * 0.17, b[0] * 1.12] : b);

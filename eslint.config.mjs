// Kontrola kódu: npx eslint js  (nebo node /cesta/k/eslint/bin/eslint.js js)
const prohlizec = Object.fromEntries(
  ('window document navigator location localStorage sessionStorage console fetch setTimeout clearTimeout setInterval ' +
   'clearInterval requestAnimationFrame cancelAnimationFrame performance Image Audio AudioContext webkitAudioContext ' +
   'WebSocket RTCPeerConnection RTCSessionDescription RTCIceCandidate getComputedStyle matchMedia screen addEventListener ' +
   'removeEventListener devicePixelRatio innerWidth innerHeight scrollTo OffscreenCanvas ImageData Blob URL atob btoa ' +
   'TextEncoder TextDecoder crypto structuredClone queueMicrotask alert AbortController createImageBitmap').split(' ').map(n => [n, 'readonly'])
);
export default [
  {
    files: ['js/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: prohlizec },
    rules: {
      'no-undef': 'error',
      'no-import-assign': 'error',
      'no-dupe-keys': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-unreachable': 'warn',
      'no-self-assign': 'warn'
    }
  }
];

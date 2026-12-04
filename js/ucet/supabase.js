/* Připojení k Supabase (adresa, veřejný klíč, volání RPC). */

// ---- vstup ----
export const SB_URL = 'https://uwgeroezmjgmvwkcynej.supabase.co',
  SB_KEY = 'sb_publishable_IeJQ4cg_EsMtTEJUXJn2rQ_RTsGchrO';
export async function rpc(fn, args) {
  const r = await fetch(SB_URL + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: sbHead(),
    body: JSON.stringify(args)
  });
  if (!r.ok) throw new Error('http');
  return r.json();
}
export function sbHead() {
  return { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };
}

// Fetches a recipe page for a signed-in cookbook member. Browsers can't do this themselves (CORS).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { extractRecipe, privateIp } from './extract.js';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function check(u: URL) {
  if (!/^https?:$/.test(u.protocol) || u.port || u.username) throw new Error('That link can’t be imported.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const literal = /^[\d.]+$/.test(host) || host.includes(':');
  const found = await Promise.allSettled([Deno.resolveDns(host, 'A'), Deno.resolveDns(host, 'AAAA')]);
  const ips = literal ? [host] : found.flatMap(r => r.status === 'fulfilled' ? r.value : []);
  if (!ips.length || ips.some(privateIp)) throw new Error('That website couldn’t be found.');
}
async function load(link: string) {
  let u = new URL(link);
  const signal = AbortSignal.timeout(12000);
  for (let hop = 0; hop < 5; hop++) {
    await check(u);
    const res = await fetch(u, { redirect: 'manual', signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RecipeImporter/1.0)', Accept: 'text/html' } });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) { await res.body?.cancel(); u = new URL(next, u); continue; }
    if (!res.ok || !res.body) { await res.body?.cancel(); throw new Error(`That website wouldn’t share the page (${res.status}).`); }
    const dec = new TextDecoder(); let html = '', size = 0;
    for await (const chunk of res.body) { size += chunk.length; if (size > 5e6) break; html += dec.decode(chunk, { stream: true }); }
    return { html, url: u.href };
  }
  throw new Error('That link redirects too many times.');
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') ?? '', key = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY')!;
    const db = createClient(Deno.env.get('SUPABASE_URL')!, key, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
    if (!user) return reply({ error: 'Please sign in first.' }, 401);
    const { data: member } = await db.from('members').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!member) return reply({ error: 'Only cookbook members can import.' }, 403);
    const { url } = await req.json();
    const page = await load(String(url));
    const recipe = extractRecipe(page.html, page.url);
    return recipe ? reply({ recipe }) : reply({ error: 'No recipe found on that page. Try pasting the text instead.' });
  } catch (e) {
    const m = e instanceof Error && /^That /.test(e.message) ? e.message : 'That page couldn’t be read. Try pasting the text instead.';
    return reply({ error: m });
  }
});

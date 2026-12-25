import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { SAMPLES } from './samples.js';
import { slugify } from './kitchen.js';
export const live = !!(SUPABASE_URL && SUPABASE_KEY);
export const state = { recipes: [], entries: [], favorites: new Set(), members: [], user: null, me: null };
export const canEdit = () => !!state.me;
export const isOwner = () => state.me?.role === 'owner';
const FIELDS = ['title', 'description', 'tags', 'servings', 'makes', 'minutes', 'image_url', 'source_url', 'ingredients', 'steps'];
const pick = r => Object.fromEntries(FIELDS.map(f => [f, r[f] ?? (f === 'makes' ? '' : r[f])]));
const freshSlug = t => { const b = slugify(t); let s = b, n = 2; while (state.recipes.some(r => r.slug === s)) s = `${b}-${n++}`; return s; };
const put = (list, x) => { const i = list.findIndex(y => y.id === x.id); i < 0 ? list.push(x) : list[i] = x; return x; };

async function shrink(file, max) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch { throw new Error('That photo type can’t be read here. Try a JPEG or PNG.'); }
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
  } finally { URL.revokeObjectURL(url); }
}

function localStore() {
  const KEY = 'cookbook-preview';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ recipes: state.recipes, entries: state.entries, favorites: [...state.favorites] })); } catch { throw new Error('This browser is out of space. Try a smaller photo.'); } };
  return {
    async load() {
      let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* start fresh */ }
      d ??= { entries: [], favorites: [], recipes: SAMPLES.map((r, i) => ({ ...r, id: 'sample-' + i, slug: slugify(r.title), created_at: new Date(Date.now() - i * 1000).toISOString() })) };
      Object.assign(state, { recipes: d.recipes, entries: d.entries, favorites: new Set(d.favorites), user: { id: 'me' }, me: { user_id: 'me', name: 'You', role: 'owner' }, members: [{ user_id: 'me', name: 'You', role: 'owner' }] });
    },
    async saveRecipe(r) { const old = state.recipes.find(x => x.id === r.id); const n = put(state.recipes, { ...(old || { id: crypto.randomUUID(), slug: freshSlug(r.title), created_at: new Date().toISOString() }), ...pick(r) }); save(); return n; },
    async deleteRecipe(id) { state.recipes = state.recipes.filter(r => r.id !== id); state.entries = state.entries.filter(e => e.recipe_id !== id); state.favorites.delete(id); save(); },
    async saveEntry(e) { put(state.entries, { rating: null, cooked_on: null, note: '', next_time: false, ...e, id: e.id || crypto.randomUUID(), author: 'me', created_at: e.created_at || new Date().toISOString() }); save(); },
    async deleteEntry(id) { state.entries = state.entries.filter(e => e.id !== id); save(); },
    async favorite(id, on) { on ? state.favorites.add(id) : state.favorites.delete(id); save(); },
    async upload(file) { return (await shrink(file, 800)).toDataURL('image/jpeg', .75); },
    async importLink() { throw new Error('Link import switches on once Supabase is connected. For now, paste the recipe text.'); },
  };
}

function supaStore() {
  // PKCE keeps sign-in codes out of the # part of the address, which the pages use.
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const all = async (table, order) => { const out = []; for (let i = 0; ; i += 1000) { const d = ok(await db.from(table).select('*').order(order).range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; } };
  const home = () => location.origin + location.pathname;
  // Offer only the sign-in methods switched on in Supabase; fall back to email if that can't be read.
  const methods = fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(6000) }).then(r => r.json()).then(s => ({ google: !!s.external.google, email: !!s.external.email })).catch(() => ({ google: false, email: true }));
  return {
    db,
    async load() {
      const { data: { session } } = await db.auth.getSession();
      state.user = session?.user || null; state.me = null; state.entries = []; state.members = []; state.favorites = new Set();
      [state.recipes, state.methods] = await Promise.all([all('recipes', 'id'), methods]);
      if (!state.user) return;
      state.members = await all('members', 'created_at'); state.me = state.members.find(m => m.user_id === state.user.id) || null;
      if (state.me) { state.entries = await all('entries', 'id'); state.favorites = new Set((await all('favorites', 'recipe_id')).map(f => f.recipe_id)); }
    },
    async saveRecipe(r) { const q = r.id ? db.from('recipes').update(pick(r)).eq('id', r.id) : db.from('recipes').insert({ ...pick(r), slug: freshSlug(r.title) }); return put(state.recipes, ok(await q.select().single())); },
    async deleteRecipe(id) { if (!ok(await db.from('recipes').delete().eq('id', id).select('id')).length) throw new Error('Only the owner or the person who added this can delete it.'); state.recipes = state.recipes.filter(r => r.id !== id); },
    async saveEntry(e) { const f = { recipe_id: e.recipe_id, cooked_on: e.cooked_on || null, rating: e.rating || null, note: e.note || '', next_time: !!e.next_time }; put(state.entries, ok(await (e.id ? db.from('entries').update(f).eq('id', e.id) : db.from('entries').insert(f)).select().single())); },
    async deleteEntry(id) { ok(await db.from('entries').delete().eq('id', id)); state.entries = state.entries.filter(e => e.id !== id); },
    async favorite(id, on) { ok(await (on ? db.from('favorites').insert({ recipe_id: id }) : db.from('favorites').delete().eq('recipe_id', id))); on ? state.favorites.add(id) : state.favorites.delete(id); },
    async upload(file) { const c = await shrink(file, 1600), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); const path = `${state.user.id}/${crypto.randomUUID()}.jpg`; ok(await db.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })); return db.storage.from('photos').getPublicUrl(path).data.publicUrl; },
    async importLink(url) { const { data, error } = await db.functions.invoke('import-recipe', { body: { url } }); if (error) throw new Error('The importer isn’t answering. Try pasting the text instead.'); if (data.error) throw new Error(data.error); return data.recipe; },
    async signIn(email, password) { ok(await db.auth.signInWithPassword({ email, password })); },
    async signUp(email, password) { return ok(await db.auth.signUp({ email, password, options: { emailRedirectTo: home() } })).session; },
    async google() { ok(await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: home(), queryParams: { prompt: 'select_account' } } })); },
    async signOut() { ok(await db.auth.signOut()); },
    async forgot(email) { ok(await db.auth.resetPasswordForEmail(email, { redirectTo: home() })); },
    async setPassword(password) { ok(await db.auth.updateUser({ password })); },
    async redeem(token, name) { return ok(await db.rpc('redeem_invite', { invite: token, display_name: name })); },
    async invite() { return `${home()}#/join/${ok(await db.from('invites').insert({ role: 'editor' }).select().single()).token}`; },
    async removeMember(id) { ok(await db.from('members').delete().eq('user_id', id)); state.members = state.members.filter(m => m.user_id !== id); },
  };
}
export const store = live ? supaStore() : localStore();

// Opslag: Supabase in productie, een geheugen-database om lokaal te testen.
// De API gebruikt de service-sleutel; de tabellen zijn met RLS dicht voor iedereen anders, zodat niemand andermans plan kan lezen.

function memoryStore() {
  const db = { competitions: [], members: [], picks: [], plans: [], subs: [], notices: new Set(), kv: {} };
  let n = 0;
  const clone = x => JSON.parse(JSON.stringify(x));
  return {
    _db: db,
    async getComp(id) { const c = db.competitions.find(x => x.id === id); return c ? clone(c) : null; },
    async getCompByCode(code) { const c = db.competitions.find(x => x.code === code); return c ? clone(c) : null; },
    async compsForUser(uid) { const ids = db.members.filter(m => m.user_id === uid).map(m => m.comp_id); return clone(db.competitions.filter(c => ids.includes(c.id))); },
    async activeComps() { return clone(db.competitions.filter(c => c.status === 'draft' || c.status === 'tour')); },
    async insertComp(row) { const c = { id: 'c' + (++n), status: 'lobby', stage_no: 0, version: 0, created_at: new Date().toISOString(), ...row }; if (db.competitions.some(x => x.code === c.code)) return null; db.competitions.push(c); return clone(c); },
    async updateComp(id, patch, version) { const c = db.competitions.find(x => x.id === id); if (!c || c.version !== version) return false; Object.assign(c, patch, { version: version + 1 }); return true; },
    async members(cid) { return clone(db.members.filter(m => m.comp_id === cid)); },
    async addMember(row) { if (db.members.some(m => m.comp_id === row.comp_id && m.user_id === row.user_id)) return false; db.members.push({ team_idx: null, ...row }); return true; },
    async updateMember(cid, uid, patch) { const m = db.members.find(x => x.comp_id === cid && x.user_id === uid); if (m) Object.assign(m, patch); },
    async picks(cid) { return clone(db.picks.filter(p => p.comp_id === cid)); },
    async addPick(row) { if (db.picks.some(p => p.comp_id === row.comp_id && p.seq === row.seq)) return false; db.picks.push(clone(row)); return true; },
    async plans(cid) { return clone(db.plans.filter(p => p.comp_id === cid)); },
    async deleteComp(id) { for (const k of ['members', 'picks', 'plans']) db[k] = db[k].filter(x => x.comp_id !== id); db.competitions = db.competitions.filter(c => c.id !== id); },
    async upsertPlan(row) { const i = db.plans.findIndex(p => p.comp_id === row.comp_id && p.stage_no === row.stage_no && p.team_idx === row.team_idx); if (i >= 0) db.plans[i] = clone(row); else db.plans.push(clone(row)); },
    // pushmeldingen
    pushLog: [], // lokaal worden meldingen niet echt verstuurd, maar hier bijgehouden
    async saveSub(uid, sub) { db.subs = db.subs.filter(s => s.endpoint !== sub.endpoint).concat({ endpoint: sub.endpoint, user_id: uid, sub: clone(sub) }); },
    async deleteSub(endpoint, uid) { db.subs = db.subs.filter(s => !(s.endpoint === endpoint && (!uid || s.user_id === uid))); },
    async subsFor(uids) { return clone(db.subs.filter(s => uids.includes(s.user_id))); },
    async markSent(cid, key) { const k = cid + '|' + key; if (db.notices.has(k)) return false; db.notices.add(k); return true; },
    async getKV(k) { return db.kv[k] ? clone(db.kv[k]) : null; },
    async setKV(k, v) { if (!(k in db.kv)) db.kv[k] = clone(v); },
    async putKV(k, v) { db.kv[k] = clone(v); }
  };
}

function supabaseStore() {
  const { createClient } = require('@supabase/supabase-js');
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    sb,
    async getComp(id) { return ok(await sb.from('competitions').select('*').eq('id', id).maybeSingle()); },
    async getCompByCode(code) { return ok(await sb.from('competitions').select('*').eq('code', code).maybeSingle()); },
    async compsForUser(uid) {
      const ids = ok(await sb.from('members').select('comp_id').eq('user_id', uid)).map(m => m.comp_id);
      return ids.length ? ok(await sb.from('competitions').select('*').in('id', ids).order('created_at', { ascending: false })) : [];
    },
    async activeComps() { return ok(await sb.from('competitions').select('*').in('status', ['draft', 'tour'])); },
    async insertComp(row) { const r = await sb.from('competitions').insert(row).select().single(); if (r.error) { if (r.error.code === '23505') return null; throw new Error(r.error.message); } return r.data; },
    async updateComp(id, patch, version) { const d = ok(await sb.from('competitions').update({ ...patch, version: version + 1 }).eq('id', id).eq('version', version).select('id')); return d.length === 1; },
    async members(cid) { return ok(await sb.from('members').select('*').eq('comp_id', cid)); },
    async addMember(row) { const r = await sb.from('members').insert(row); if (r.error) { if (r.error.code === '23505') return false; throw new Error(r.error.message); } return true; },
    async updateMember(cid, uid, patch) { ok(await sb.from('members').update(patch).eq('comp_id', cid).eq('user_id', uid)); },
    async picks(cid) { return ok(await sb.from('picks').select('*').eq('comp_id', cid).order('seq')); },
    async addPick(row) { const r = await sb.from('picks').insert(row); if (r.error) { if (r.error.code === '23505') return false; throw new Error(r.error.message); } return true; },
    async plans(cid) { return ok(await sb.from('plans').select('*').eq('comp_id', cid)); },
    async deleteComp(id) { ok(await sb.from('competitions').delete().eq('id', id)); }, // leden, picks en plannen gaan mee (on delete cascade)
    async upsertPlan(row) { ok(await sb.from('plans').upsert({ ...row, updated_at: new Date().toISOString() })); },
    async saveSub(uid, sub) { ok(await sb.from('push_subs').upsert({ endpoint: sub.endpoint, user_id: uid, sub })); },
    async deleteSub(endpoint, uid) { let q = sb.from('push_subs').delete().eq('endpoint', endpoint); if (uid) q = q.eq('user_id', uid); ok(await q); },
    async subsFor(uids) { return ok(await sb.from('push_subs').select('endpoint, user_id, sub').in('user_id', uids)); },
    async markSent(cid, key) { const r = await sb.from('notices').insert({ comp_id: cid, key }); if (r.error) { if (r.error.code === '23505') return false; throw new Error(r.error.message); } return true; },
    async getKV(k) { const d = ok(await sb.from('app_kv').select('value').eq('key', k).maybeSingle()); return d ? d.value : null; },
    async setKV(k, v) { const r = await sb.from('app_kv').insert({ key: k, value: v }); if (r.error && r.error.code !== '23505') throw new Error(r.error.message); },
    async putKV(k, v) { const r = await sb.from('app_kv').upsert({ key: k, value: v }, { onConflict: 'key' }); if (r.error) throw new Error(r.error.message); },
    async userFromToken(token) { const { data, error } = await sb.auth.getUser(token); if (error || !data || !data.user) return null; return { id: data.user.id, email: data.user.email }; }
  };
}

let STORE = null;
function getStore() {
  if (!STORE) STORE = process.env.SUPABASE_URL ? supabaseStore() : memoryStore();
  return STORE;
}
module.exports = { getStore, memoryStore, setStore: s => (STORE = s) };

// Vercel-functie: /api/game?a=<actie>. Inloggen gaat via Supabase; de browser stuurt zijn token mee.
const { handle } = require('../lib/api');
const { getStore } = require('../lib/store');

module.exports = async (req, res) => {
  try {
    const action = (req.query && req.query.a) || '';
    const input = req.method === 'GET' ? req.query : (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {});
    const store = getStore();
    let user = null;
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Bearer ') && store.userFromToken) user = await store.userFromToken(auth.slice(7));
    else if (!process.env.SUPABASE_URL && req.headers['x-test-user']) user = { id: String(req.headers['x-test-user']) }; // alleen lokaal testen
    const out = await handle(action, input, user);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(out);
  } catch (e) {
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Er ging iets mis op de server' });
  }
};

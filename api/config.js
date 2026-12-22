// De browser haalt hier de publieke gegevens op: Supabase (de anon-sleutel is bedoeld om publiek te zijn) en de publieke sleutel voor pushmeldingen.
const { getStore } = require('../lib/store');
const { vapid } = require('../lib/notify');
module.exports = async (req, res) => {
  let push = null;
  try { push = (await vapid(getStore())).publicKey; } catch (e) { console.error('vapid', e.message); }
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({ url: process.env.SUPABASE_URL || null, anonKey: process.env.SUPABASE_ANON_KEY || null, push });
};

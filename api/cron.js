// Dagelijkse opruimronde (Vercel Cron). Ritten en picks worden ook afgehandeld zodra iemand het spel opent.
const { handle } = require('../lib/api');
module.exports = async (req, res) => {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).end();
  try { await handle('tick', {}, null); res.status(200).json({ ok: true }); } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
};

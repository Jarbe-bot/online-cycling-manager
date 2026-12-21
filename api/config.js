// De browser haalt hier de publieke Supabase-gegevens op (de anon-sleutel is bedoeld om publiek te zijn).
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({ url: process.env.SUPABASE_URL || null, anonKey: process.env.SUPABASE_ANON_KEY || null });
};

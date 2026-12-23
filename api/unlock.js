// Checks the PIN on the server. Set ID_PIN (6 digits) in Vercel > Settings > Environment Variables to change it.
// Limit: 5 wrong tries per day. With no database the count is kept in a signed cookie and in server memory.
const crypto = require('crypto');
const signatures = require('./_signatures');
const hash = v => crypto.createHash('sha256').update(String(v)).digest();
const LIMIT = 5;
const secret = hash(JSON.stringify(signatures)); // private, and unrelated to the PIN
const sign = text => crypto.createHmac('sha256', secret).update(text).digest('hex');
const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Philippine date
const memory = new Map();

function used(req, key) {
  const [day, count, mac] = (/(?:^|;\s*)tries=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '').split('.');
  const fromCookie = day === today() && mac === sign(`${day}.${count}`) ? Number(count) : 0;
  return Math.max(fromCookie, memory.get(key) || 0);
}
function remember(res, key, count) {
  memory.set(key, count);
  const text = `${today()}.${count}`;
  res.setHeader('Set-Cookie', `tries=${text}.${sign(text)}; Path=/api; Max-Age=86400; HttpOnly; SameSite=Strict${process.env.VERCEL ? '; Secure' : ''}`);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0];
  const key = `${today()}|${ip}`;
  const count = used(req, key);
  if (req.method === 'GET') return res.status(200).json({ left: Math.max(0, LIMIT - count) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (count >= LIMIT) return res.status(429).json({ left: 0 });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  if (!crypto.timingSafeEqual(hash(body.pin || ''), hash(process.env.ID_PIN || '122693'))) {
    remember(res, key, count + 1); // counted before the delay, so parallel guesses count too
    await new Promise(r => setTimeout(r, 800));
    return res.status(401).json({ left: LIMIT - count - 1 });
  }
  remember(res, key, 0);
  res.status(200).json({ signatures });
};

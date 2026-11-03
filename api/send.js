// Sends the booking form through Simply.com's own mail server as kontakt@bplimo.dk, so it
// arrives as ordinary mail from the company's own address. On rwent.dk, mails from a shared
// form service never reached a Simply inbox, so this is the primary route here too.
// Needs two environment variables in Vercel: SMTP_USER (kontakt@bplimo.dk) and SMTP_PASS.
const nodemailer = require('nodemailer');

const TO = 'kontakt@bplimo.dk';
const ALLOWED_ORIGINS = ['https://www.bplimo.dk', 'https://bplimo.dk'];
const LIMIT = { name: 120, phone: 40, email: 160, service: 60, car: 60, when: 80, from: 200, to: 200, pax: 4, flight: 20, message: 4000 };
const recent = new Map(); // best-effort rate limit per IP while the function stays warm

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

module.exports = async (req, res) => {
  const configured = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

  // GET tells the page (and us) whether direct sending is set up, without revealing anything else
  if (req.method === 'GET') return res.status(200).json({ ok: true, configured });
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });

  const origin = req.headers.origin || '';
  if (origin && !ALLOWED_ORIGINS.includes(origin) && !origin.endsWith('.vercel.app')) {
    return res.status(403).json({ ok: false, error: 'origin' });
  }
  if (!configured) return res.status(503).json({ ok: false, error: 'not_configured' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (hits.length >= 20) return res.status(429).json({ ok: false, error: 'rate' });
  recent.set(ip, [...hits, now]);

  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (b.botcheck) return res.status(200).json({ ok: true }); // honeypot: pretend success, send nothing

  const f = {};
  for (const k of Object.keys(LIMIT)) f[k] = clean(b[k], LIMIT[k]);
  if (!f.name || !f.phone || !f.from || !f.when || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) {
    return res.status(400).json({ ok: false, error: 'invalid' });
  }

  const rows = [
    ['Navn', f.name], ['Telefon', f.phone], ['E-mail', f.email], ['Ydelse', f.service || '–'], ['Bil', f.car || '–'],
    ['Tidspunkt', f.when], ['Afhentning', f.from], ['Destination', f.to || '–'], ['Passagerer', f.pax || '–'],
    ['Flynummer', f.flight || '–'], ['Besked', f.message || '–'],
  ];
  const note = 'Sendt fra bookingformularen på bplimo.dk. Svar direkte på denne mail for at skrive til kunden.';
  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n') + '\n\n' + note;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1a1a1a">
    <h2 style="margin:0 0 16px;font-size:20px">Ny booking: ${esc(f.service || 'Forespørgsel')}</h2>
    <table cellpadding="8" style="border-collapse:collapse">${rows.map(([k, v]) =>
      `<tr><td style="color:#666;vertical-align:top;border-bottom:1px solid #eee">${k}</td><td style="border-bottom:1px solid #eee;white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table>
    <p style="color:#888;font-size:13px;margin-top:18px">${note}</p></div>`;

  try {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.simply.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      // fail fast so the visitor isn't left waiting and the page can use its fallback
      connectionTimeout: 6000, greetingTimeout: 5000, socketTimeout: 8000,
    });
    await transporter.sendMail({
      from: `"bplimo.dk" <${process.env.SMTP_USER}>`,
      to: TO,
      replyTo: `"${f.name.replace(/"/g, '')}" <${f.email}>`,
      subject: `Booking: ${f.service || 'Forespørgsel'} – ${f.when} – ${f.name}`,
      text,
      html,
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('send failed:', err && err.code, err && err.responseCode, err && err.message);
    return res.status(502).json({ ok: false, error: 'smtp' });
  }
};

// Front page, Danish and English: cabin light, name sign, doors and booking form
const T = document.documentElement.lang === 'en' ? {
  you: 'Your name', thanks: 'Thank you', missing: 'Something is missing. See the marked fields.', sending: 'Sending your request …',
  mail: 'Your mail app opens with the request filled in. Press send there.', failed: 'Your request was not sent. Try again, or call +45 28 68 90 50.',
} : {
  you: 'Dit navn', thanks: 'Tak', missing: 'Der mangler noget. Se de markerede felter.', sending: 'Sender forespørgslen …',
  mail: 'Dit mailprogram åbner med forespørgslen udfyldt. Tryk send dér.', failed: 'Forespørgslen blev ikke sendt. Prøv igen, eller ring på +45 28 68 90 50.',
};

// Ambient light in the cabin
$('light').addEventListener('click', e => {
  const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
  e.currentTarget.setAttribute('aria-checked', on); $('cabin').dataset.light = on ? 'on' : 'off';
});

// The visitor's name appears on the chauffeur's sign, as large as the sign allows
const form = $('booking-form'), sign = $('sign');
const write = text => {
  sign.textContent = text; let size = 12.5;
  do { size *= .94; sign.style.fontSize = size + 'cqi'; } while (size > 3 && (sign.scrollWidth > sign.clientWidth + 1 || sign.scrollHeight > sign.clientHeight + 1));
};
const showName = () => write(form.elements.name.value.trim().slice(0, 60) || T.you);
form.elements.name.addEventListener('input', () => showName());
document.fonts.ready.then(() => showName());

// Doors. Wide screens: one always stays open. Phones: the door above closes while this one opens,
// so the page is scrolled along and the tapped door ends up right under the header.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
for (const d of document.querySelectorAll('.door')) d.firstElementChild.addEventListener('click', e => {
  if (innerWidth >= 1100) { if (d.open) e.preventDefault(); return; }
  if (d.open) return;
  const from = d.getBoundingClientRect().top, to = header.offsetHeight + 6, start = performance.now(), ms = calm.matches ? 1 : 900;
  let live = true; const stop = () => { live = false; };
  addEventListener('touchstart', stop, { once: true, passive: true }); addEventListener('wheel', stop, { once: true, passive: true });
  requestAnimationFrame(function step(now) {
    if (!live) return;
    const k = Math.min(1, Math.max(0, (now - start) / ms)), ease = k * k * (3 - 2 * k);
    scrollBy({ top: d.getBoundingClientRect().top - from - (to - from) * ease, behavior: 'instant' });
    if (k < 1) requestAnimationFrame(step);
  });
});

// Service choice: door links preselect it, and only airport rides ask for a flight number
const flightRow = $('flight-row');
const syncService = () => { flightRow.hidden = form.elements.service.value !== 'Lufthavnstransfer'; };
for (const r of form.elements.service) r.addEventListener('change', syncService);
for (const a of document.querySelectorAll('[data-service]')) a.addEventListener('click', () => { form.elements.service.value = a.dataset.service; syncService(); });
const TRIPS = { lufthavnstransfer: 'Lufthavnstransfer', timekoersel: 'Timekørsel', 'event-og-vip': 'Event og VIP', bryllupskoersel: 'Bryllupskørsel', konfirmationskoersel: 'Konfirmationskørsel', 'airport-transfer': 'Lufthavnstransfer', 'hourly-chauffeur': 'Timekørsel', 'event-and-vip': 'Event og VIP', 'wedding-car': 'Bryllupskørsel', 'confirmation-car': 'Konfirmationskørsel' };
const trip = TRIPS[document.referrer.split(/[?#]/)[0].split('/').pop()];
if (trip) form.elements.service.value = trip;
syncService();

const today = new Date(), pad = n => String(n).padStart(2, '0');
$('f-date').min = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

// Plain messages under each field instead of browser bubbles
form.noValidate = true;
const needed = [...form.querySelectorAll('[data-need]')];
for (const el of needed) {
  const err = document.createElement('span'); err.className = 'f__err'; err.id = el.id + '-err'; el.after(err); el.setAttribute('aria-describedby', err.id);
  el.addEventListener('input', () => {
    if (el.validity.valid) mark(el, false);
    if (status.className === 'err' && !form.querySelector('[aria-invalid="true"]')) setStatus('');
  });
}
function mark(el, bad) { el.setAttribute('aria-invalid', bad); $(el.id + '-err').textContent = bad ? el.dataset.need : ''; }
const check = () => {
  let first = null;
  for (const el of needed) { const bad = !el.checkValidity() || !el.value.trim(); mark(el, bad); if (bad) first = first || el; }
  if (first) first.focus();
  return !first;
};

// Booking form: sends through Simply's mail server via /api/send (arrives as ordinary mail from
// kontakt@bplimo.dk). If that isn't available it uses Web3Forms when a key is set, else the mail app.
const WEB3FORMS_KEY = '';
const status = $('form-status'), sendBtn = form.querySelector('button[type="submit"]');
const setStatus = (text, cls) => { status.textContent = text; status.className = cls || ''; };

async function sendDirect(d) {
  const res = await fetch('/api/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    const err = new Error(data.error || res.status);
    // only fall back when the mail server itself is unavailable, not when the input was rejected
    err.fallback = !['invalid', 'rate', 'origin'].includes(data.error);
    throw err;
  }
}
async function sendWeb3Forms(subject, fields, d) {
  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject, from_name: 'bplimo.dk', replyto: d.email, ...fields, botcheck: d.botcheck }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.message || res.status);
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!check()) return setStatus(T.missing, 'err');
  const f = form.elements, v = k => f[k].value.trim();
  const when = new Date(v('date') + 'T' + v('time')).toLocaleString('da-DK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const d = { name: v('name'), phone: v('phone'), email: v('email'), service: v('service'), car: v('car'), when, from: v('from'), to: v('to'), pax: v('pax'),
    flight: flightRow.hidden ? '' : v('flight'), message: (document.documentElement.lang === 'en' ? 'Booket på den engelske side. ' : '') + v('message'), botcheck: f.botcheck.checked };
  const subject = `Booking: ${d.service} – ${when}`;
  const fields = { Navn: d.name, Telefon: d.phone, 'E-mail': d.email, Ydelse: d.service, Bil: d.car, Tidspunkt: when,
    Afhentning: d.from, Destination: d.to || '–', Passagerer: d.pax, Flynummer: d.flight || '–', Besked: d.message || '–' };
  sendBtn.disabled = true; setStatus(T.sending);
  try {
    try { await sendDirect(d); }
    catch (direct) {
      if (direct.fallback === false) throw direct;
      if (WEB3FORMS_KEY) await sendWeb3Forms(subject, fields, d);
      else {
        const body = Object.entries(fields).map(([k, x]) => `${k}: ${x}`).join('\n');
        setStatus(T.mail);
        location.href = `mailto:kontakt@bplimo.dk?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        return;
      }
    }
    const first = d.name.split(/\s+/)[0];
    form.reset(); syncService(); setStatus(''); write(`${T.thanks}, ${first}`);
    form.hidden = true; $('done').hidden = false; $('done-h').textContent = `${T.thanks}, ${first}`; $('done').focus();
  } catch (err) {
    setStatus(T.failed, 'err');
  } finally { sendBtn.disabled = false; }
});
$('again').addEventListener('click', () => { $('done').hidden = true; form.hidden = false; showName(); $('f-name').focus(); });

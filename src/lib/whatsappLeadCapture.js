// src/lib/whatsappLeadCapture.js
// ============================================================================
// FAST WHATSAPP LEAD GRABBING
// ============================================================================
// Every WhatsApp CTA on the public site used to be a plain wa.me link: the
// visitor jumped straight into WhatsApp and nothing about them ever reached
// the CRM. If nobody happened to read that chat, the enquiry was gone.
//
// This module is the capture layer behind those CTAs. Design rules:
//
//   1. NEVER block the hand-off. WhatsApp opens on the same user gesture that
//      submitted the form; the database write is fired in the background and
//      is never awaited. A slow network must not cost us the chat.
//   2. SURVIVE the hand-off. The insert goes out via fetch({ keepalive: true })
//      so it still completes after the browser backgrounds the tab to switch
//      into the WhatsApp app — the exact moment a normal fetch gets killed.
//   3. NEVER lose a lead. If the write fails anyway (offline, RLS, 5xx) the
//      lead is queued in localStorage and retried on the next page load and
//      on the next `online` event.
//   4. ASK ONCE. After the first capture the visitor is remembered, so every
//      later WhatsApp tap goes straight through with zero friction and is
//      logged as a repeat enquiry instead.
// ============================================================================


const QUEUE_KEY   = 'fanbe_wa_lead_queue';
const VISITOR_KEY = 'fanbe_wa_visitor';

// Matches every WhatsApp deep-link shape used across the site.
const WHATSAPP_URL_RE = /^https?:\/\/(?:api\.whatsapp\.com|(?:web\.|chat\.)?whatsapp\.com|wa\.me)\//i;

// ── THE BUSINESS NUMBER ─────────────────────────────────────────────────────
// Every CTA on the site already hardcodes this number, but a couple of call
// sites build a numberless `wa.me/?text=…` link, and openLeadForm() has no
// URL to read at all. So the hand-off never trusts the URL it intercepted:
// it rebuilds the chat link around this one number.
export const BUSINESS_WHATSAPP = '918076146988';

// Note the manual encodeURIComponent rather than URLSearchParams: the latter
// encodes a space as "+", which WhatsApp renders literally in the message box.
export const whatsappChatUrl = (text = '') =>
  `https://wa.me/${BUSINESS_WHATSAPP}` + (text ? `?text=${encodeURIComponent(text)}` : '');

// Opens the chat on the gesture that submitted the form. window.open is tried
// first so the site (and its confirmation) stays put; if the browser refuses
// the popup it returns null, and only then do we navigate the tab itself.
export const openWhatsAppChat = (text = '', open = window.open) => {
  const url = whatsappChatUrl(text);
  let win = null;
  try { win = open(url, '_blank'); } catch { win = null; }
  if (!win) window.location.href = url;
  return url;
};

export const isWhatsAppUrl = (url) =>
  typeof url === 'string' && WHATSAPP_URL_RE.test(url.trim());

// ── PHONE ───────────────────────────────────────────────────────────────────

// Indian mobile numbers start 6-9. Accepts 9876543210, 09876543210,
// +91 98765 43210, 919876543210 — all collapse to the same 10 digits.
export const toTenDigits = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 11 && digits.startsWith('0'))  return digits.slice(1);
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith('091')) return digits.slice(3);
  return '';
};

export const isValidIndianMobile = (raw) => /^[6-9]\d{9}$/.test(toTenDigits(raw));

// Storage format matches the bulk importer (`+91XXXXXXXXXX`) so the CRM's
// duplicate checks keep working across both entry paths.
export const toStoredPhone = (raw) => {
  const ten = toTenDigits(raw);
  return ten ? `+91${ten}` : String(raw || '').trim();
};

// ── REMEMBERED VISITOR ──────────────────────────────────────────────────────

export const getSavedVisitor = () => {
  try {
    const raw = localStorage.getItem(VISITOR_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && isValidIndianMobile(v.phone) ? v : null;
  } catch { return null; }
};

export const saveVisitor = ({ name, phone }) => {
  try {
    localStorage.setItem(VISITOR_KEY, JSON.stringify({
      name:  String(name || '').trim(),
      phone: toTenDigits(phone),
      savedAt: new Date().toISOString(),
    }));
  } catch { /* private mode — capture still worked, only the memory is lost */ }
};

export const forgetVisitor = () => {
  try { localStorage.removeItem(VISITOR_KEY); } catch { /* ignore */ }
};

// ── ATTRIBUTION ─────────────────────────────────────────────────────────────

// Where did this enquiry come from? Campaign params + referrer + page, folded
// into the notes field so the team can see it without a schema change.
export const collectAttribution = () => {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const pick = (k) => (params.get(k) || '').slice(0, 80) || undefined;
    return {
      page:     window.location.pathname + window.location.search,
      referrer: (document.referrer || '').slice(0, 200) || undefined,
      utmSource:   pick('utm_source'),
      utmMedium:   pick('utm_medium'),
      utmCampaign: pick('utm_campaign'),
      ref:         pick('ref') || pick('agent'),
    };
  } catch { return {}; }
};

// The body of the note only. submit_website_lead adds the 🟢/🔁 marker and
// the timestamp itself, off the server clock in IST — putting them here too
// would print the heading twice, once per clock, and the visitor's phone
// clock is not evidence of when the enquiry arrived.
const buildNotes = ({ message, attribution = {} }) => {
  const lines = [];
  if (message)              lines.push(`Message: "${message}"`);
  if (attribution.page)     lines.push(`Page: ${attribution.page}`);
  if (attribution.ref)      lines.push(`Ref: ${attribution.ref}`);
  const utm = [attribution.utmSource, attribution.utmMedium, attribution.utmCampaign]
    .filter(Boolean).join(' / ');
  if (utm)                  lines.push(`Campaign: ${utm}`);
  if (attribution.referrer) lines.push(`Referrer: ${attribution.referrer}`);
  return lines.join('\n');
};

// ── EMAIL TO THE OWNER ──────────────────────────────────────────────────────
// Sends the lead straight to the owner's inbox, in parallel with the CRM
// write and independent of it — if Supabase is having a bad day the enquiry
// still lands somewhere a human will see it.
//
// Goes through Web3Forms so there is no server to run and nothing to deploy.
// Its access key is issued as public — it does nothing but post a form to the
// one inbox it was created for — and being VITE_-prefixed it is inlined into
// the client bundle at build time either way. It is kept in an env var rather
// than in this file so the inbox can be changed, or the key rotated, without
// a code change. With no key set the email is skipped and the CRM write is
// unaffected, so a missing setting degrades quietly instead of breaking.
const WEB3FORMS_KEY = (import.meta.env.VITE_WEB3FORMS_KEY || '').trim();
const NOTIFIED_KEY  = 'fanbe_wa_notified';
const NOTIFY_WINDOW_MS = 6 * 60 * 60 * 1000;

// One tap opens WhatsApp; some people tap three times. Don't mail the same
// number more than once every six hours.
const alreadyNotified = (phone) => {
  try {
    const seen = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
    const last = seen[phone];
    return !!last && (Date.now() - last) < NOTIFY_WINDOW_MS;
  } catch { return false; }
};

const markNotified = (phone) => {
  try {
    const seen = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
    const cutoff = Date.now() - NOTIFY_WINDOW_MS;
    const fresh = Object.fromEntries(Object.entries(seen).filter(([, t]) => t > cutoff));
    fresh[phone] = Date.now();
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(fresh));
  } catch { /* ignore */ }
};

/** Fire and forget. Never throws — the email must never put the lead at risk. */
export const notifyLeadByEmail = async ({
  name, phone, project, message, source = 'WhatsApp', attribution = {},
} = {}) => {
  if (!WEB3FORMS_KEY) return { success: false, skipped: 'no_key' };
  if (alreadyNotified(phone)) return { success: false, skipped: 'throttled' };

  const ten = toTenDigits(phone);
  const who = String(name || '').trim() || 'Naam nahi diya';
  markNotified(phone);

  try {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        subject: `🟢 Nayi ${source} lead: ${who}${ten ? ` (${ten})` : ''}`,
        from_name: 'Fanbe Website',
        // Web3Forms mails every extra field through as a labelled row.
        Naam:     who,
        Phone:    ten ? `+91 ${ten}` : phone,
        Project:  project || '—',
        Source:   source,
        Message:  message || '—',
        Page:     attribution.page || '—',
        Campaign: [attribution.utmSource, attribution.utmMedium, attribution.utmCampaign]
          .filter(Boolean).join(' / ') || '—',
        Ref:      attribution.ref || '—',
        Time:     new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        Call:     ten ? `tel:+91${ten}` : '—',
        WhatsApp: ten ? `https://wa.me/91${ten}` : '—',
      }),
    });
    if (!res.ok) throw new Error(`Web3Forms responded ${res.status}`);
    return { success: true };
  } catch (err) {
    console.warn('[WA Lead] email notification failed:', err && err.message);
    return { success: false, error: err && err.message };
  }
};

// ── WRITE PATH ──────────────────────────────────────────────────────────────

// Talks to PostgREST directly instead of going through supabase-js, for two
// reasons that both matter on a phone mid-hand-off:
//
//   • keepalive — a normal fetch is cancelled when the browser backgrounds
//     the tab to switch into WhatsApp; a keepalive request still completes.
//   • a real timeout — supabase-js does not reject promptly when the network
//     drops (it sat pending indefinitely in testing), so the queue-and-retry
//     fallback never got a chance to run and the lead was silently lost.
// ── WHERE LEADS GO ──────────────────────────────────────────────────────────
// Not the project the rest of the site uses. admin.fanbegroup.com's "FANBE
// Leads" page reads public.leads in its own Supabase project, so that is
// where a website enquiry has to land to be seen. Overridable by env so the
// destination can move without a code change; the key is a publishable one
// that already ships in the admin portal's own browser bundle, so the
// fallback is a default, not a secret.
const LEADS_URL = import.meta.env.VITE_LEADS_SUPABASE_URL
  || 'https://fnpslbqzftcohwjongkv.supabase.co';
const LEADS_KEY = import.meta.env.VITE_LEADS_SUPABASE_KEY
  || 'sb_publishable_JhV30q8maecFY3Z8mdfRBg_IBqQR2Ez';

const restFetch = async (path, { method = 'GET', body, prefer, timeoutMs = 8000, keepalive = false } = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${LEADS_URL}/rest/v1/${path}`, {
      method,
      headers: {
        'apikey':        LEADS_KEY,
        'Authorization': `Bearer ${LEADS_KEY}`,
        'Content-Type':  'application/json',
        ...(prefer ? { 'Prefer': prefer } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      keepalive,
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    if (!res.ok) {
      const err = new Error(`Supabase ${method} ${path} failed (${res.status}): ${text}`);
      // 23505 = unique violation. This table currently has no unique index on
      // phone (only the id primary key), so this never fires today — it is
      // here so that adding one later turns duplicates into a clean success
      // rather than a retry loop.
      err.isDuplicate = res.status === 409 || text.includes('23505');
      throw err;
    }
    return text ? JSON.parse(text) : null;
  } finally {
    clearTimeout(timer);
  }
};

// The whole write, server-side. anon holds no privilege on public.leads in
// the leads project — a direct insert comes back 42501 "permission denied for
// table leads" — so capture goes through one SECURITY DEFINER function that
// also does the duplicate check, which the browser can no longer do itself.
// See supabase/migrations/20261206_fanbe_leads_website_capture.sql.
const submitLeadRpc = (args) =>
  restFetch('rpc/submit_website_lead', {
    method: 'POST',
    body: args,
    timeoutMs: 10000,
    keepalive: true,
  });

/**
 * Capture a website enquiry as a CRM lead.
 *
 * Fire and forget — callers must NOT await this before handing off to
 * WhatsApp. Resolves `{ success, duplicate?, queued?, error? }`; never throws.
 */
export const captureLead = async ({
  name,
  phone,
  email = '',
  project,
  message,
  source = 'WhatsApp',
  label,
  interestLevel = 'Hot',
  attribution,
  _fromQueue = false,
} = {}) => {
  const storedPhone = toStoredPhone(phone);
  if (!isValidIndianMobile(phone)) {
    return { success: false, error: 'invalid_phone' };
  }

  const attr = attribution || collectAttribution();
  const noteLabel = label || (source === 'WhatsApp' ? 'WhatsApp enquiry' : `${source} enquiry`);

  // Independent of everything below, and deliberately not awaited: the inbox
  // copy should go out even if the CRM write then fails. Skipped on a queue
  // retry, which is replaying a lead that was already mailed first time round.
  if (!_fromQueue) {
    notifyLeadByEmail({ name, phone: storedPhone, project, message, source, attribution: attr });
  }
  const payload = {
    name, phone: storedPhone, email, project, message,
    source, label: noteLabel, interestLevel, attribution: attr,
  };

  try {
    // The 🟢/🔁 marker and the IST timestamp are added server-side, so what
    // goes up is just the enquiry itself.
    const result = await submitLeadRpc({
      p_phone:          storedPhone,
      p_name:           String(name || '').trim(),
      p_email:          email || '',
      p_project:        project || null,
      p_source:         source === 'WhatsApp' ? 'WhatsApp' : 'Website',
      p_interest_level: interestLevel,
      p_label:          noteLabel,
      p_details:        buildNotes({ message, attribution: attr, label: noteLabel }),
    });

    // The function reports a bad number rather than throwing. Queueing that
    // would retry it forever, so it is dropped — the email still went out.
    if (result && result.ok === false) {
      console.warn('[WA Lead] rejected by server:', result.error);
      return { success: false, error: result.error };
    }

    return { success: true, duplicate: !!(result && result.duplicate) };
  } catch (err) {
    console.warn('[WA Lead] capture failed, queueing for retry:', err && err.message);
    if (!_fromQueue) enqueueLead(payload);
    return { success: false, queued: !_fromQueue, error: err && err.message };
  }
};

// ── RETRY QUEUE ─────────────────────────────────────────────────────────────

const readQueue = () => {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
};

const writeQueue = (items) => {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-50))); }
  catch { /* storage full or blocked — nothing we can do */ }
};

const enqueueLead = (payload) => {
  const queue = readQueue();
  queue.push({ ...payload, queuedAt: new Date().toISOString(), attempts: 0 });
  writeQueue(queue);
};

let flushing = false;

/** Retry every queued lead. Safe to call repeatedly; self-throttles. */
export const flushLeadQueue = async () => {
  if (flushing) return;
  const queue = readQueue();
  if (!queue.length) return;

  flushing = true;
  const remaining = [];
  try {
    for (const item of queue) {
      // Give up after 5 tries rather than retrying a permanently bad row forever.
      if ((item.attempts || 0) >= 5) continue;
      const result = await captureLead({ ...item, _fromQueue: true });
      if (!result.success && result.error !== 'invalid_phone') {
        remaining.push({ ...item, attempts: (item.attempts || 0) + 1 });
      }
    }
    writeQueue(remaining);
    const sent = queue.length - remaining.length;
    if (sent > 0) console.log(`[WA Lead] flushed ${sent} queued lead(s)`);
  } finally {
    flushing = false;
  }
};

export const getQueuedLeadCount = () => readQueue().length;

/** Named wrapper kept for the WhatsApp call sites. */
export const captureWhatsAppLead = (args = {}) =>
  captureLead({ source: 'WhatsApp', ...args });

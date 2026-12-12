// src/context/WhatsAppLeadContext.jsx
// ============================================================================
// Site-wide interceptor that replaces every WhatsApp CTA with a lead form.
// ============================================================================
// WhatsApp CTAs are scattered across ~20 files as hardcoded `wa.me` links —
// some as <a href>, some as onClick + window.open. Rather than editing every
// call site (and having the next one added silently bypass capture), this
// provider intercepts the *intent* at two chokepoints:
//
//   1. a capture-phase document click listener, for <a href="…wa.me…">
//   2. a patched window.open, for the imperative call sites. The patch is
//      best-effort: if the host property is read-only the assignment is
//      skipped, because throwing here blanks the whole page.
//
// The form is a gate, not a dead end. No CTA reaches WhatsApp until a number
// has been left — there is no skip, and no browser trick around it — but once
// the form is submitted the chat opens straight away, on the same gesture, so
// the visitor still gets the conversation they asked for and we still get the
// lead.
// ============================================================================

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import WhatsAppLeadModal from '@/components/WhatsAppLeadModal';
import { projectsData } from '@/data/projectsData';
import {
  isWhatsAppUrl,
  getSavedVisitor,
  saveVisitor,
  captureWhatsAppLead,
  flushLeadQueue,
  collectAttribution,
  recordFirstTouch,
  openWhatsAppChat,
} from '@/lib/whatsappLeadCapture';

// Where a wa.me URL is parked once it has been taken out of an href.
const WA_HREF_ATTR = 'data-wa-href';

const WhatsAppLeadContext = createContext({ openLeadForm: () => {} });
export const useWhatsAppLead = () => useContext(WhatsAppLeadContext);

// Read the prefilled chat text out of a wa.me / api.whatsapp.com link. The
// visitor never sees it now, but it says which CTA they pressed, so it is
// worth keeping on the lead note for whoever calls them back.
const readPrefillText = (url) => {
  try { return new URL(url, window.location.origin).searchParams.get('text') || ''; }
  catch { return ''; }
};

const projectFromPath = (pathname) => {
  const match = pathname.match(/^\/projects\/([^/]+)/);
  if (!match) return '';
  const project = projectsData.find(p => p.slug === match[1]);
  return project ? project.title : '';
};

// Host objects like window.open can be frozen by a popup blocker or a privacy
// extension. This file is an ES module, so a bare assignment throws TypeError
// ("Cannot assign to read only property 'open'") and the error boundary
// replaces the page. Skip the write when the descriptor says it is not
// writable. The try/catch still covers hosts that report a writable
// descriptor and throw anyway.
const windowOpenIsAssignable = () => {
  try {
    const desc = Object.getOwnPropertyDescriptor(window, 'open');
    if (!desc) return typeof window.open === 'function';
    if ('writable' in desc) return desc.writable === true;
    return typeof desc.set === 'function';
  } catch {
    return false;
  }
};

export const WhatsAppLeadProvider = ({ children }) => {
  const { pathname } = useLocation();
  const [pending, setPending] = useState(null);   // { url, project, message }

  // Employees working inside the CRM (and brokers in their portal) must never
  // hit the visitor grab sheet — their WhatsApp clicks are outbound, not leads.
  const enabled = !pathname.startsWith('/crm') && !pathname.startsWith('/broker');

  // Refs, not deps: the window.open patch must be installed exactly once, so
  // it reads the current route/enabled state at call time instead of being
  // torn down and reinstalled on every navigation.
  const enabledRef = useRef(enabled);
  const projectRef = useRef('');
  // The real window.open, kept aside before the patch below replaces it.
  // Opening the chat through the patched one would be caught by our own
  // interceptor and reopen the form in a loop.
  const nativeOpenRef = useRef(null);

  useEffect(() => {
    enabledRef.current = enabled;
    projectRef.current = projectFromPath(pathname);
  }, [enabled, pathname]);

  // Anything stranded by an earlier failed write goes out now.
  useEffect(() => {
    flushLeadQueue();
    // Must run on the landing page, before any internal navigation drops the
    // campaign params from the URL — otherwise a lead submitted from /contact
    // looks sourceless even when the visit started on a Facebook ad.
    recordFirstTouch();
    const onOnline = () => flushLeadQueue();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Returns true when the navigation was swallowed and the form was shown —
  // which, on the public site, is every WhatsApp URL. A returning visitor
  // gets the same form with their details already filled in, so they confirm
  // rather than retype; nobody is passed through to WhatsApp.
  const handleIntent = useCallback((url) => {
    if (!enabledRef.current || !isWhatsAppUrl(url)) return false;
    setPending({
      project: projectRef.current,
      message: readPrefillText(url),
      visitor: getSavedVisitor(),
    });
    return true;
  }, []);

  // ── Chokepoint 1: <a href="…wa.me…"> ──────────────────────────────────────
  //
  // Intercepting the click alone is not enough. While the wa.me URL sits in
  // the href, the browser offers its own ways around us that no JavaScript
  // can veto: ctrl/cmd-click, middle-click, right-click → "Open link in new
  // tab", "Copy link address". Each of those reaches WhatsApp with no number
  // captured. So the URL is moved off the href into a data attribute and the
  // element is left behaving as a button; the click handler reads it from
  // there. Nothing the browser can act on is left in the DOM.
  useEffect(() => {
    if (!enabled) return;   // CRM/broker links are staff tools — leave them alone

    const disarm = (root) => {
      const nodes = root.querySelectorAll
        ? root.querySelectorAll('a[href*="wa.me"], a[href*="whatsapp.com"]')
        : [];
      nodes.forEach((a) => {
        const href = a.getAttribute('href');
        if (!href || !isWhatsAppUrl(href)) return;
        a.setAttribute(WA_HREF_ATTR, href);
        a.removeAttribute('href');
        a.removeAttribute('target');
        a.setAttribute('role', 'button');
        if (!a.hasAttribute('tabindex')) a.setAttribute('tabindex', '0');
        a.style.cursor = 'pointer';
      });
    };

    disarm(document);
    // React re-renders put the href straight back, so keep watching.
    const observer = new MutationObserver(() => disarm(document));
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['href'],
    });

    const onClick = (e) => {
      if (e.defaultPrevented) return;
      const el = e.target?.closest?.(`[${WA_HREF_ATTR}], a[href]`);
      if (!el) return;
      const url = el.getAttribute(WA_HREF_ATTR) || el.getAttribute('href');
      if (!url || !isWhatsAppUrl(url)) return;
      if (handleIntent(url)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    // Keyboard activation on a disarmed link: it is a button now, so Enter
    // and Space should open the sheet the way a real button would.
    const onKeyDown = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target?.closest?.(`[${WA_HREF_ATTR}]`);
      if (!el) return;
      const url = el.getAttribute(WA_HREF_ATTR);
      if (!url || !isWhatsAppUrl(url)) return;
      if (handleIntent(url)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      observer.disconnect();
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [handleIntent, enabled]);

  // ── Chokepoint 2: window.open('https://wa.me/…') ──────────────────────────
  // A WhatsApp URL is swallowed and never passed to the real window.open.
  // Everything else opens as normal. Anchor clicks are already covered above;
  // this patch exists for onClick handlers that call window.open directly.
  // If it cannot be installed, those handlers fall through to the browser
  // instead of taking the site down.
  useEffect(() => {
    let native = null;
    let patched = false;

    try {
      if (typeof window.open === 'function') {
        native = window.open.bind(window);
        nativeOpenRef.current = native;
      }
      if (native && windowOpenIsAssignable()) {
        window.open = (url, ...rest) => {
          if (handleIntent(url)) return null;
          return native(url, ...rest);
        };
        patched = true;
      }
    } catch {
      patched = false;
    }

    return () => {
      if (!patched || !native) return;
      try { window.open = native; }
      catch { /* locked after install — leave the wrapper in place */ }
    };
  }, [handleIntent]);

  // The hand-off, also wired to the confirmation screen's fallback button for
  // the case where the browser refused the popup.
  const openChat = useCallback(() => {
    openWhatsAppChat(pending?.message || '', nativeOpenRef.current || window.open);
  }, [pending]);

  const handleSubmit = useCallback(({ name, phone }) => {
    const intent = pending;
    if (!intent) return;

    // Remembered so a later enquiry comes back pre-filled.
    saveVisitor({ name, phone });

    // Fire and forget — deliberately NOT awaited, so the confirmation shows
    // instantly. A failed write is queued and retried; the notification email
    // goes out on its own path.
    captureWhatsAppLead({
      name,
      phone,
      project: intent.project,
      message: intent.message,
      source:  'WhatsApp',
      attribution: collectAttribution(),
    });

    // Then hand over to WhatsApp. This must stay in the same synchronous
    // block as the submit click: the moment we await anything the browser
    // stops treating the open as user-initiated and blocks it as a popup.
    // The write above uses keepalive precisely so it survives the switch.
    openChat();
  }, [pending, openChat]);

  const handleClose = useCallback(() => setPending(null), []);

  // Imperative entry point for new call sites: useWhatsAppLead().openLeadForm()
  const openLeadForm = useCallback((url = 'https://wa.me/') => {
    handleIntent(url);
  }, [handleIntent]);

  return (
    <WhatsAppLeadContext.Provider value={{ openLeadForm }}>
      {children}
      <WhatsAppLeadModal
        isOpen={!!pending}
        project={pending?.project}
        knownVisitor={pending?.visitor}
        onOpenChat={openChat}
        onSubmit={handleSubmit}
        onClose={handleClose}
      />
    </WhatsAppLeadContext.Provider>
  );
};

export default WhatsAppLeadProvider;

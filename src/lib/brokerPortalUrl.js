// src/lib/brokerPortalUrl.js
// ============================================================================
// Where brokers log in
// ============================================================================
// There are two broker logins in production and only one of them works.
//
//   admin.fanbegroup.com  — its own Supabase project, live. Signs a broker in
//                           by broker ID in any shape ("5048", "FNB05048") or
//                           by mobile number, with the mobile number as the
//                           first-time password.
//
//   this site, /broker/login — points at the Fanbe-CRM Supabase project, which
//                           is paused, and accepts an email address only. It
//                           also mints IDs as "FNB-05048", with a hyphen the
//                           other system does not use, so a broker who types
//                           the ID printed on their card cannot get in at all.
//
// So every broker entry point on the marketing site sends them to the portal
// that works, rather than the site keeping a second login of its own. One
// door; nothing to keep in step.
// ============================================================================

export const BROKER_PORTAL_URL = 'https://admin.fanbegroup.com/broker/dashboard';

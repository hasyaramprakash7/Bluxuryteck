// Pages Function: forwards every /api/* request on bluxurytech.com to the
// "bluxurytech" Worker (lead form, uploads, admin, live WebSocket) through a
// service binding. The URL, headers (incl. CF-Connecting-IP), cookies and
// WebSocket upgrades pass through unchanged, so the Worker's same-origin and
// rate-limit checks see the real site and visitor.
export function onRequest({ request, env }) {
  return env.API.fetch(request);
}

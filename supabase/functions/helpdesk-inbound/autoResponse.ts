// Pure building for the reporter-facing auto-response sent once, when a
// brand-new ticket is first created (SETUP.md "Auto-response"). No Deno/
// network APIs here so it's unit-testable with plain Node (see
// autoResponse.test.ts). The actual send lives in index.ts, next to the
// other new-ticket notifications it's triggered alongside (the plain-text
// alternative for that send reuses parse.ts's htmlToText rather than
// duplicating it here).

// Desk admins write [Name] and [#TICKET-ID] into their template in
// Admin > Auto-response; this is the one place that knows how to fill them
// in. A missing name falls back to "there" rather than leaving a blank.
export function renderAutoResponseHtml(template: string, opts: { name: string | null; ticketNumber: number | null }): string {
  const name = (opts.name || '').trim() || 'there'
  const ticketLabel = opts.ticketNumber != null ? `#${opts.ticketNumber}` : '(pending)'
  return template.replaceAll('[Name]', name).replaceAll('[#TICKET-ID]', ticketLabel)
}

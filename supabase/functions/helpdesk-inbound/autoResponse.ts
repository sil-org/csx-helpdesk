// Pure building for the reporter-facing auto-response sent once, when a
// brand-new ticket is first created (SETUP.md "Auto-response"). No Deno/
// network APIs here so it's unit-testable with plain Node (see
// autoResponse.test.ts). The actual send lives in index.ts, next to the
// other new-ticket notifications it's triggered alongside (the plain-text
// alternative for that send reuses parse.ts's htmlToText rather than
// duplicating it here).

// The AI draft (see generate-draft) is written to end with the desk's own
// sign-off, so a human agent can send it as-is from the compose box. This
// auto-response goes out unreviewed, so it gets its own fixed signature
// instead, naming itself as an AI in training rather than the desk's usual
// sign-off.
export const AI_SIGNATURE = 'Kind regards,\nClaude (helpdesk agent in training)\nSIL Global Help Desk'

// Removes the desk's own sign-off line from the end of a draft body, if
// present, so it isn't followed immediately by AI_SIGNATURE. Best-effort: the
// model is instructed (prompt.ts SIGN-OFF rule) to end with exactly this
// line, but isn't guaranteed to.
export function stripDeskSignOff(body: string, deskSignature: string | null): string {
  const signOff = (deskSignature || 'Kind regards, SIL Global Help Desk').trim()
  const trimmed = body.trimEnd()
  if (signOff && trimmed.toLowerCase().endsWith(signOff.toLowerCase())) {
    return trimmed.slice(0, trimmed.length - signOff.length).trimEnd()
  }
  return trimmed
}

// Plain-text to HTML for the AI-response block below. Same rules as
// send-reply/textToHtml.ts, duplicated per this codebase's existing
// per-function convention (see send-forward-outside/index.ts) rather than
// shared, since each is a few lines.
function textToHtml(text: string): string {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return escaped
    .split(/\n{2,}/)
    .map((p) => p.split('\n').join('<br>'))
    .map((p) => `<p style="margin:0 0 12px;line-height:1.7;">${p}</p>`)
    .join('\n')
}

// The AI's suggested answer, styled as a self-contained card with inline
// styles (so it renders the same regardless of what the admin's own template
// looks like), ending with AI_SIGNATURE instead of the desk's sign-off.
function buildAiResponseHtml(draftBody: string, deskSignature: string | null): string {
  const body = stripDeskSignOff(draftBody, deskSignature)
  const full = `${body}\n\n${AI_SIGNATURE}`
  return `<div style="max-width:620px;margin:0 auto 16px;padding:20px 24px;background:#ffffff;border-radius:12px;border:0.5px solid #d4d2ca;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a18;">
<p style="margin:0 0 14px;font-size:11px;font-weight:500;color:#888780;text-transform:uppercase;letter-spacing:0.06em;">Suggested answer</p>
${textToHtml(full)}
</div>`
}

// Desk admins write [Name] and [#TICKET-ID] into their template in
// Admin > Auto-response; this is the one place that knows how to fill them
// in. A missing name falls back to "there" rather than leaving a blank.
//
// When a draft was ready in time (aiDraftBody), it's inserted right after the
// template's <body> tag, so the AI's suggested answer appears above the
// desk's own acknowledgement content (common topics, login help, other
// desks). No draft yet (still generating, or the ticket didn't need one) just
// sends the template alone, same as before.
export function renderAutoResponseHtml(template: string, opts: {
  name: string | null
  ticketNumber: number | null
  aiDraftBody?: string | null
  deskSignature?: string | null
}): string {
  const name = (opts.name || '').trim() || 'there'
  const ticketLabel = opts.ticketNumber != null ? `#${opts.ticketNumber}` : '(pending)'
  const filled = template.replaceAll('[Name]', name).replaceAll('[#TICKET-ID]', ticketLabel)
  if (!opts.aiDraftBody?.trim()) return filled
  const aiBlock = buildAiResponseHtml(opts.aiDraftBody, opts.deskSignature ?? null)
  return filled.includes('<body>') ? filled.replace('<body>', `<body>\n${aiBlock}\n`) : `${aiBlock}\n${filled}`
}

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { getServiceAccountToken } from '../_shared/googleAuth.ts'
import { CLASSIFY_SYSTEM_PROMPT, CLASSIFY_TOOL, buildClassifierUserMessage } from './classify.ts'
import type { ClassificationResult } from './classify.ts'
import { dedupe } from './dedupe.ts'
import type { ExistingProposal } from './dedupe.ts'
import { buildBatchedComment } from './comment.ts'
import type { ProposalForComment } from './comment.ts'

// The nightly learning-loop job (spec section 11, build order item 7c/7d):
// for every desk with a knowledge-base Doc, finds each AI draft the agent
// edited or rewrote before sending, asks Claude whether the difference is a
// real knowledge correction, and if so proposes a knowledge-base change —
// deduplicated against what's already pending or decided, then delivered as
// one batched comment on the desk's Doc (the service account there is a
// commenter only; see test-kb-comment, now replaced by this), tagging
// HELPDESK_KB_REVIEW_MENTION if set. There is no separate review page: the
// reviewer sees the Doc's own comment-notification email, replies or edits
// the Doc directly, and resolves the comment once applied — nothing here
// changes the Doc itself. corpus_proposals is kept mainly so a recurring
// correction is recognized and merged rather than proposed again every
// night; decide_corpus_proposal exists if anyone wants to also record a
// decision there, but it's optional. Run nightly by pg_cron (after the KB
// refresh, so target_entry_ref matching sees today's Doc), or on demand with
// the same x-helpdesk-secret as refresh-kb-cache.
//
// What this does NOT do yet (spec section 11's other signal): the on-resolve
// "Covered / Wrong or out of date / Missing" rating. That needs its own
// schema and ticket-screen UI; this job only reads the draft-versus-sent
// signal, which is already being captured (record_draft_outcome).

const ANTHROPIC_MODEL = Deno.env.get('HELPDESK_DRAFT_MODEL') || 'claude-sonnet-5-5'
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages'
const DRIVE = 'https://www.googleapis.com/drive/v3'
// The token's power is bounded by the Doc's own sharing: the service account
// is only a commenter there, so it cannot edit or delete anything else
// whatever the scope (see test-kb-comment, which this replaces).
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive'

type Db = ReturnType<typeof createClient>

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders() })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const secret = Deno.env.get('HELPDESK_KB_REFRESH_SECRET')
  if (!secret || req.headers.get('x-helpdesk-secret') !== secret) return json({ error: 'unauthorized' }, 401)

  try {
    const apiKey = Deno.env.get('HELPDESK_ANTHROPIC_API_KEY')
    if (!apiKey) return json({ error: 'HELPDESK_ANTHROPIC_API_KEY is not configured' }, 500)
    const saEmail = Deno.env.get('HELPDESK_GOOGLE_SERVICE_ACCOUNT_EMAIL')
    const saKey = Deno.env.get('HELPDESK_GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY')
    if (!saEmail || !saKey) return json({ error: 'HELPDESK_GOOGLE_SERVICE_ACCOUNT_EMAIL / _PRIVATE_KEY not configured' }, 500)

    const body: { desk_id?: string } = await req.json().catch(() => ({}))

    const db: Db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      db: { schema: 'helpdesk' },
      auth: { persistSession: false },
    })

    let deskQuery = db.from('desk_settings').select('desk_id, kb_doc_id').not('kb_doc_id', 'is', null)
    if (body.desk_id) deskQuery = deskQuery.eq('desk_id', body.desk_id)
    const { data: desks, error: deskErr } = await deskQuery
    if (deskErr) throw deskErr
    if (body.desk_id && !desks?.length) return json({ error: 'that desk has no knowledge base Doc set' }, 404)

    const driveToken = await getServiceAccountToken(saEmail, saKey, DRIVE_SCOPE)

    const results = []
    for (const desk of desks ?? []) {
      try {
        results.push({ desk_id: desk.desk_id, ...(await reviewDesk(db, desk.desk_id, desk.kb_doc_id, apiKey, driveToken)) })
      } catch (err) {
        results.push({ desk_id: desk.desk_id, error: (err as Error).message })
      }
    }
    return json({ desks: results })
  } catch (err) {
    return json({ error: (err as Error).message }, 500)
  }
})

interface DraftRow {
  id: string
  ticket_id: string
  body: string
  sent_message_id: string
}

async function reviewDesk(db: Db, deskId: string, kbDocId: string, apiKey: string, driveToken: string) {
  const { data: deskTickets, error: tErr } = await db.from('tickets')
    .select('id, ticket_number, subject').eq('current_desk_id', deskId)
  if (tErr) throw tErr
  const ticketIds = (deskTickets ?? []).map((t) => t.id)
  if (!ticketIds.length) return { drafts_reviewed: 0, proposals_created: 0, proposals_merged: 0, proposals_skipped: 0, comment_posted: false }

  const { data: drafts, error: dErr } = await db.from('ticket_drafts')
    .select('id, ticket_id, body, sent_message_id')
    .in('ticket_id', ticketIds)
    .in('outcome', ['edited', 'rewritten'])
    .is('reviewed_for_learning_at', null)
    .not('sent_message_id', 'is', null)
  if (dErr) throw dErr
  if (!drafts?.length) return { drafts_reviewed: 0, proposals_created: 0, proposals_merged: 0, proposals_skipped: 0, comment_posted: false }

  const { data: kbCache } = await db.from('desk_kb_cache').select('content, source_doc_id').eq('desk_id', deskId).maybeSingle()
  const kbContent = kbCache?.source_doc_id === kbDocId ? kbCache.content : null

  const { data: existingRows, error: exErr } = await db.from('corpus_proposals')
    .select('id, kind, target_entry_ref, proposed_text, status, source_ticket_ids')
    .eq('desk_id', deskId)
  if (exErr) throw exErr
  const existing: (ExistingProposal & { source_ticket_ids: string[] })[] = existingRows ?? []

  let created = 0
  let merged = 0
  let skipped = 0
  const delivered: (ProposalForComment & { proposalId: string; justCreated: boolean })[] = []

  for (const draft of drafts as DraftRow[]) {
    try {
      const ticket = deskTickets!.find((t) => t.id === draft.ticket_id)
      const classification = await classifyOne(db, apiKey, draft, ticket?.subject ?? null, kbContent)
      await db.from('ticket_drafts').update({ reviewed_for_learning_at: new Date().toISOString() }).eq('id', draft.id)

      if (classification.category !== 'knowledge_correction' || !classification.proposed_text) continue

      const kind = classification.kind ?? 'new'
      const verdict = dedupe(
        { kind, target_entry_ref: classification.target_entry_ref, proposed_text: classification.proposed_text },
        existing,
      )

      if (verdict.action === 'skip') { skipped++; continue }

      if (verdict.action === 'merge') {
        const target = existing.find((e) => e.id === verdict.into)!
        const sourceIds = [...new Set([...(target.source_ticket_ids ?? []), draft.ticket_id])]
        await db.from('corpus_proposals').update({ source_ticket_ids: sourceIds }).eq('id', target.id)
        // Keep the in-memory copy in sync too, so a third draft in this same
        // run that also merges into this proposal sees every id so far, not
        // just what was in the database at the start of this run.
        target.source_ticket_ids = sourceIds
        merged++
        delivered.push({
          proposalId: target.id, justCreated: false, kind: target.kind,
          target_entry_ref: target.target_entry_ref, proposed_text: target.proposed_text,
          sourceTicketNumbers: ticketNumbersFor(sourceIds, deskTickets!),
        })
        continue
      }

      const { data: inserted, error: insErr } = await db.from('corpus_proposals').insert({
        desk_id: deskId,
        kind,
        target_entry_ref: classification.target_entry_ref ?? null,
        proposed_text: classification.proposed_text,
        source_ticket_ids: [draft.ticket_id],
        origin: 'draft_diff',
        status: 'pending',
      }).select('id').single()
      if (insErr) throw insErr
      created++
      existing.push({
        id: inserted.id, kind, target_entry_ref: classification.target_entry_ref ?? null,
        proposed_text: classification.proposed_text, status: 'pending', source_ticket_ids: [draft.ticket_id],
      })
      delivered.push({
        proposalId: inserted.id, justCreated: true, kind,
        target_entry_ref: classification.target_entry_ref ?? null,
        current_text_quote: classification.current_text_quote ?? null,
        proposed_text: classification.proposed_text,
        sourceTicketNumbers: ticketNumbersFor([draft.ticket_id], deskTickets!),
      })
    } catch (err) {
      console.error(`kb-nightly-review: draft ${draft.id} failed:`, (err as Error).message)
    }
  }

  let commentPosted = false
  if (delivered.length) {
    const commentText = buildBatchedComment(delivered, Deno.env.get('HELPDESK_KB_REVIEW_MENTION'))
    const res = await fetch(`${DRIVE}/files/${kbDocId}/comments?fields=id&supportsAllDrives=true`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driveToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: commentText }),
    })
    if (!res.ok) {
      console.error(`kb-nightly-review: posting comment to ${kbDocId} failed: ${res.status} ${await res.text()}`)
    } else {
      commentPosted = true
      const { id: commentId } = await res.json()
      const justCreatedIds = delivered.filter((d) => d.justCreated).map((d) => d.proposalId)
      if (justCreatedIds.length) {
        await db.from('corpus_proposals').update({ comment_id: commentId }).in('id', justCreatedIds)
      }
    }
  }

  return { drafts_reviewed: drafts.length, proposals_created: created, proposals_merged: merged, proposals_skipped: skipped, comment_posted: commentPosted }
}

function ticketNumbersFor(ticketIds: string[], tickets: { id: string; ticket_number: number }[]): number[] {
  return ticketIds.map((id) => tickets.find((t) => t.id === id)?.ticket_number).filter((n): n is number => n != null)
}

async function classifyOne(
  db: Db, apiKey: string, draft: DraftRow, ticketSubject: string | null, kbContent: string | null,
): Promise<ClassificationResult> {
  const { data: msgs, error } = await db.from('ticket_messages')
    .select('id, direction, body, created_at')
    .eq('ticket_id', draft.ticket_id).eq('internal', false).order('created_at')
  if (error) throw error

  const threadText = (msgs ?? []).map((m) => `[${m.direction === 'inbound' ? 'the reporter' : 'an agent'}]\n${m.body}`).join('\n\n---\n\n')
  // The exact reply record_draft_outcome linked when the agent sent it,
  // not just "the last outbound message" — the ticket may have moved on
  // since (reopened, replied to again) before tonight's job ran.
  const sentReplyBody = (msgs ?? []).find((m) => m.id === draft.sent_message_id)?.body ?? ''

  const userMessage = buildClassifierUserMessage({
    deskKbContent: kbContent, ticketSubject, threadText, aiDraftBody: draft.body, sentReplyBody,
  })

  const res = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 1000,
      system: CLASSIFY_SYSTEM_PROMPT,
      // This model rejects forced tool_choice (400), same as generate-draft.
      messages: [{ role: 'user', content: `${userMessage}\n\nRespond by calling the submit_classification tool. Do not write plain text.` }],
      tools: [CLASSIFY_TOOL],
      tool_choice: { type: 'auto' },
    }),
  })
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${await res.text()}`)
  const data = await res.json()
  const toolUse = data.content?.find((b: { type: string }) => b.type === 'tool_use')
  if (!toolUse) throw new Error('Claude response had no submit_classification tool call')
  return toolUse.input as ClassificationResult
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders(), 'Content-Type': 'application/json' } })
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }
}

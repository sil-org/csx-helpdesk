import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLASSIFY_TOOL, buildClassifierUserMessage } from './classify.ts'

test('buildClassifierUserMessage includes the subject, thread, draft, sent reply and KB content', () => {
  const msg = buildClassifierUserMessage({
    deskKbContent: 'Reset steps: ...',
    ticketSubject: "Can't sign in",
    threadText: '[the reporter]\nHelp, I cannot sign in.\n\n---\n\n[Jo]\nTry resetting your password at ...',
    aiDraftBody: 'Try the forgot-password link.',
    sentReplyBody: 'Try resetting your password at ...',
  })
  assert.match(msg, /Can't sign in/)
  assert.match(msg, /cannot sign in/)
  assert.match(msg, /Try the forgot-password link/)
  assert.match(msg, /Try resetting your password at/)
  assert.match(msg, /Reset steps/)
})

test('buildClassifierUserMessage says plainly when there is no KB content yet', () => {
  const msg = buildClassifierUserMessage({
    deskKbContent: null,
    ticketSubject: null,
    threadText: 'thread',
    aiDraftBody: 'draft',
    sentReplyBody: 'sent',
  })
  assert.match(msg, /no knowledge base content yet/)
})

test('CLASSIFY_TOOL only requires category, so style/personalization/no-difference calls need nothing else', () => {
  assert.deepEqual(CLASSIFY_TOOL.input_schema.required, ['category'])
  assert.deepEqual(
    new Set(Object.keys(CLASSIFY_TOOL.input_schema.properties)),
    new Set(['category', 'kind', 'target_entry_ref', 'current_text_quote', 'proposed_text']),
  )
})

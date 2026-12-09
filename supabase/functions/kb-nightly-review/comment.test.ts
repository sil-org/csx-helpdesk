import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildBatchedComment } from './comment.ts'

test('buildBatchedComment numbers each proposal, naming the entry, current and proposed text, and source tickets', () => {
  const text = buildBatchedComment([
    { kind: 'amend', target_entry_ref: 'Password reset', current_text_quote: 'Old steps.', proposed_text: 'New steps.', sourceTicketNumbers: [101, 107] },
    { kind: 'new', proposed_text: 'VPN needs the Cisco client.', sourceTicketNumbers: [112] },
  ])
  assert.match(text, /^2 proposed knowledge-base changes/)
  assert.match(text, /1\. Amend "Password reset"/)
  assert.match(text, /Current: Old steps\./)
  assert.match(text, /Proposed: New steps\./)
  assert.match(text, /From tickets: #101, #107/)
  assert.match(text, /2\. New entry/)
  assert.match(text, /Proposed: VPN needs the Cisco client\./)
  assert.match(text, /From ticket: #112/)
})

test('buildBatchedComment uses singular wording for exactly one proposal', () => {
  const text = buildBatchedComment([{ kind: 'new', proposed_text: 'Something.', sourceTicketNumbers: [5] }])
  assert.match(text, /^1 proposed knowledge-base change from/)
})

test('buildBatchedComment omits the Current line when there is no quote to show', () => {
  const text = buildBatchedComment([{ kind: 'amend', target_entry_ref: 'X', proposed_text: 'Y.', sourceTicketNumbers: [1] }])
  assert.doesNotMatch(text, /Current:/)
})

test('buildBatchedComment never includes ticket content, only ticket numbers', () => {
  const text = buildBatchedComment([{ kind: 'new', proposed_text: 'A generic fact.', sourceTicketNumbers: [42] }])
  assert.doesNotMatch(text, /reporter|email|@/)
})

test('buildBatchedComment tags the reviewer with a leading "+email", the form Drive turns into a mention', () => {
  const text = buildBatchedComment([{ kind: 'new', proposed_text: 'Something.', sourceTicketNumbers: [5] }], 'kate_brenner@sil.org')
  assert.match(text, /^\+kate_brenner@sil\.org 1 proposed knowledge-base change/)
})

test('buildBatchedComment has no mention at all when no reviewer email is given', () => {
  const text = buildBatchedComment([{ kind: 'new', proposed_text: 'Something.', sourceTicketNumbers: [5] }])
  assert.doesNotMatch(text, /^\+/)
})

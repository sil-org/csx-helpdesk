import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AI_SIGNATURE, renderAutoResponseHtml, stripDeskSignOff } from './autoResponse.ts'

test('renderAutoResponseHtml fills in name and ticket number', () => {
  const out = renderAutoResponseHtml('<p>Hi [Name], see [#TICKET-ID].</p>', { name: 'Jo', ticketNumber: 42 })
  assert.equal(out, '<p>Hi Jo, see #42.</p>')
})

test('renderAutoResponseHtml falls back when name or ticket number is missing', () => {
  const out = renderAutoResponseHtml('<p>Hi [Name], see [#TICKET-ID].</p>', { name: null, ticketNumber: null })
  assert.equal(out, '<p>Hi there, see (pending).</p>')
})

test('renderAutoResponseHtml replaces every occurrence', () => {
  const out = renderAutoResponseHtml('[Name]... [Name] again, [#TICKET-ID] and [#TICKET-ID]', { name: 'Jo', ticketNumber: 1 })
  assert.equal(out, 'Jo... Jo again, #1 and #1')
})

test('renderAutoResponseHtml with no draft yet sends only the template, unchanged', () => {
  const template = '<html><body><p>Hi [Name].</p></body></html>'
  const out = renderAutoResponseHtml(template, { name: 'Jo', ticketNumber: 1, aiDraftBody: null })
  assert.equal(out, '<html><body><p>Hi Jo.</p></body></html>')
})

test('renderAutoResponseHtml inserts the AI draft right after <body>, ahead of the template content', () => {
  const template = '<html><body><p>Hi [Name], see [#TICKET-ID].</p></body></html>'
  const out = renderAutoResponseHtml(template, {
    name: 'Jo',
    ticketNumber: 7,
    aiDraftBody: 'Try resetting your password.\n\nKind regards, SIL Global Help Desk',
    deskSignature: null,
  })
  assert.match(out, /<body>\s*<div[^>]*>[\s\S]*Try resetting your password[\s\S]*<\/div>\s*<p>Hi Jo, see #7\.<\/p>/)
})

test('renderAutoResponseHtml replaces the desk sign-off with AI_SIGNATURE, not both', () => {
  const template = '<html><body></body></html>'
  const out = renderAutoResponseHtml(template, {
    name: 'Jo',
    ticketNumber: 7,
    aiDraftBody: 'Try that again.\n\nKind regards, SIL Global Help Desk',
    deskSignature: null,
  })
  assert.ok(out.includes('Claude (helpdesk agent in training)'))
  assert.equal((out.match(/Kind regards/g) ?? []).length, 1)
})

test('stripDeskSignOff removes the configured sign-off from the end of the body', () => {
  const out = stripDeskSignOff('Try that again.\n\nKind regards, Dallas Help Desk', 'Kind regards, Dallas Help Desk')
  assert.equal(out, 'Try that again.')
})

test('stripDeskSignOff falls back to the default sign-off when the desk has none configured', () => {
  const out = stripDeskSignOff('Try that again.\n\nKind regards, SIL Global Help Desk', null)
  assert.equal(out, 'Try that again.')
})

test('stripDeskSignOff leaves the body alone when it does not end with the sign-off', () => {
  const out = stripDeskSignOff('Try that again.', 'Kind regards, Dallas Help Desk')
  assert.equal(out, 'Try that again.')
})

test('AI_SIGNATURE names Claude as an agent in training, not the desk itself', () => {
  assert.equal(AI_SIGNATURE, 'Kind regards,\nClaude (helpdesk agent in training)\nSIL Global Help Desk')
})

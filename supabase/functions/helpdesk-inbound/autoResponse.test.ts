import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderAutoResponseHtml } from './autoResponse.ts'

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

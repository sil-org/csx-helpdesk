import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dedupe } from './dedupe.ts'

test('creates a new proposal when nothing existing is close', () => {
  const verdict = dedupe(
    { kind: 'new', proposed_text: 'VPN requires the Cisco client, not the built-in Windows one.' },
    [{ id: 'a', kind: 'new', target_entry_ref: null, proposed_text: 'CrashPlan backup issues go to crashplan_admin@sil.org.', status: 'pending' }],
  )
  assert.deepEqual(verdict, { action: 'create' })
})

test('merges into an existing pending proposal amending the same entry', () => {
  const verdict = dedupe(
    { kind: 'amend', target_entry_ref: 'Password reset', proposed_text: 'Different wording of the same fix.' },
    [{ id: 'p1', kind: 'amend', target_entry_ref: 'password reset', proposed_text: 'Something else entirely about the same heading.', status: 'pending' }],
  )
  assert.deepEqual(verdict, { action: 'merge', into: 'p1' })
})

test('merges into an existing pending proposal with similar enough wording, even for a new entry', () => {
  const verdict = dedupe(
    { kind: 'new', proposed_text: 'Printer driver install fails on the new laptops after the November update.' },
    [{ id: 'p2', kind: 'new', target_entry_ref: null, proposed_text: 'Printer driver installation fails on the new laptops since the November update.', status: 'pending' }],
  )
  assert.deepEqual(verdict, { action: 'merge', into: 'p2' })
})

test('skips (does not recreate) a near-duplicate of a rejected proposal', () => {
  const verdict = dedupe(
    { kind: 'amend', target_entry_ref: 'VPN setup', proposed_text: 'Use the Cisco client.' },
    [{ id: 'p3', kind: 'amend', target_entry_ref: 'VPN setup', proposed_text: 'Use the Cisco client, not the built-in one.', status: 'rejected' }],
  )
  assert.equal(verdict.action, 'skip')
})

test('skips a near-duplicate already applied to the knowledge base', () => {
  const verdict = dedupe(
    { kind: 'new', proposed_text: 'Workday access requests go through hrsystemsupport@sil.org.' },
    [{ id: 'p4', kind: 'new', target_entry_ref: null, proposed_text: 'Workday access requests go through hrsystemsupport@sil.org now.', status: 'applied' }],
  )
  assert.equal(verdict.action, 'skip')
})

test('does not merge an amendment into a new-entry proposal for an unrelated topic', () => {
  const verdict = dedupe(
    { kind: 'amend', target_entry_ref: 'Password reset', proposed_text: 'Totally unrelated VPN detail about Cisco clients.' },
    [{ id: 'p5', kind: 'new', target_entry_ref: null, proposed_text: 'CrashPlan backups should finish within 24 hours.', status: 'pending' }],
  )
  assert.deepEqual(verdict, { action: 'create' })
})

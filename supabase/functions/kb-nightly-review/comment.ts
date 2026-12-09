// Pure building of the one batched Doc comment per desk per night (spec
// section 11, "Delivery by Doc comment"). Google's API can't reliably anchor
// a comment to a specific entry, so each proposal names the entry, quotes
// the current text, gives the proposed text, and lists source tickets by
// number only — never quoted ticket content, since anyone with the Doc can
// read comments. No Deno/network APIs here so it's unit-testable with plain
// Node (see comment.test.ts).
//
// There is no review page: review happens in the Doc's own comment thread.
// A reviewer email in Drive's comment-mention form (a bare "+their@email")
// is recognized the same as typing it in the Docs UI — it tags that person
// and emails them, as long as they already have access to the Doc.

export interface ProposalForComment {
  kind: 'new' | 'amend'
  target_entry_ref?: string | null
  current_text_quote?: string | null
  proposed_text: string
  sourceTicketNumbers: number[]
}

export function buildBatchedComment(proposals: ProposalForComment[], mentionEmail?: string | null): string {
  const lines: string[] = [
    `${mentionEmail ? `+${mentionEmail} ` : ''}${proposals.length} proposed knowledge-base ` +
    `${proposals.length === 1 ? 'change' : 'changes'} from tonight's review of agent corrections to AI drafts. ` +
    `Reply here to discuss, edit the entry yourself, then resolve this comment once it's applied — nothing here ` +
    `changes the document on its own.`,
  ]
  proposals.forEach((p, i) => {
    lines.push('')
    lines.push(`${i + 1}. ${p.kind === 'amend' ? `Amend "${p.target_entry_ref}"` : 'New entry'}`)
    if (p.kind === 'amend' && p.current_text_quote) lines.push(`Current: ${p.current_text_quote}`)
    lines.push(`Proposed: ${p.proposed_text}`)
    lines.push(`From ticket${p.sourceTicketNumbers.length === 1 ? '' : 's'}: ${p.sourceTicketNumbers.map((n) => `#${n}`).join(', ')}`)
  })
  return lines.join('\n')
}

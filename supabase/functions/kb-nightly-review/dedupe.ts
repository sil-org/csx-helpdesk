// Pure dedup logic for a newly classified knowledge-correction against a
// desk's existing corpus_proposals (spec section 11: "deduplicate against
// open and rejected proposals"). No embeddings are wired up in this app
// (spec decision 14 moved to per-desk Google Docs instead of a shared
// embedded corpus), so this compares the same target entry and a simple
// word-overlap similarity instead. No Deno/network APIs here so it's
// unit-testable with plain Node (see dedupe.test.ts).

export interface ExistingProposal {
  id: string
  kind: 'new' | 'amend'
  target_entry_ref: string | null
  proposed_text: string
  status: 'pending' | 'approved' | 'rejected' | 'applied'
}

export interface Candidate {
  kind: 'new' | 'amend'
  target_entry_ref?: string
  proposed_text: string
}

export type DedupeVerdict =
  | { action: 'create' }
  | { action: 'merge'; into: string } // add this ticket as another source on an existing pending proposal
  | { action: 'skip'; reason: string }

const SIMILARITY_THRESHOLD = 0.6

function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/\s+/g, ' ')
}

function wordSet(s: string): Set<string> {
  return new Set(normalize(s).split(/[^a-z0-9]+/).filter(Boolean))
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let intersection = 0
  for (const w of a) if (b.has(w)) intersection++
  return intersection / (a.size + b.size - intersection)
}

// Finds the closest existing proposal for the same desk, if any: the same
// target entry (for an amendment), or similar enough proposed text (either
// kind). Looks at every status so a proposal already rejected or applied is
// never silently recreated.
export function dedupe(candidate: Candidate, existing: ExistingProposal[]): DedupeVerdict {
  const candWords = wordSet(candidate.proposed_text)

  for (const e of existing) {
    const sameTarget = candidate.kind === 'amend' && e.kind === 'amend'
      && candidate.target_entry_ref && e.target_entry_ref
      && normalize(candidate.target_entry_ref) === normalize(e.target_entry_ref)
    const similarText = jaccard(candWords, wordSet(e.proposed_text)) >= SIMILARITY_THRESHOLD
    if (!sameTarget && !similarText) continue

    switch (e.status) {
      case 'pending':
        return { action: 'merge', into: e.id }
      case 'rejected':
        return { action: 'skip', reason: 'a desk admin already rejected a near-identical proposal' }
      case 'applied':
        return { action: 'skip', reason: 'already applied to the knowledge base' }
      case 'approved':
        return { action: 'skip', reason: 'already approved, awaiting apply' }
    }
  }
  return { action: 'create' }
}

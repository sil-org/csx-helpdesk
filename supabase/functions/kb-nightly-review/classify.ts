// Pure prompt-building for the nightly learning-loop classifier (spec
// section 11, "Draft versus sent (the main signal)"). No Deno/network APIs
// here so it's unit-testable with plain Node (see classify.test.ts).
//
// For each draft an agent edited or rewrote before sending, this asks Claude
// to decide whether the difference is worth a knowledge-base proposal: a real
// correction (propose it), just a style change, just personalization for this
// one requester, or no meaningful difference at all. Only a knowledge
// correction may become a corpus_proposals row; see dedupe.ts and index.ts.

export interface ClassifyInput {
  deskKbContent: string | null
  ticketSubject: string | null
  threadText: string // the public thread up to and including the agent's sent reply
  aiDraftBody: string
  sentReplyBody: string
}

export const CLASSIFY_SYSTEM_PROMPT = `You compare an AI-drafted help desk reply with the reply a human agent actually sent instead, to decide whether the agent corrected real knowledge that belongs in the team's knowledge base, or just changed wording or personalized it for this one requester. A human reviews everything you propose before anything changes in the knowledge base.

Pick exactly one category:
- knowledge_correction: the sent reply states a fact, procedure, contact, policy or step that is new, different from, or more specific than the knowledge base given below, and that would help with a future, different ticket too.
- style: the substance is the same as the draft; only wording, tone, formatting or length differ.
- personalization: the only differences are specific to this one requester (their name, their account specifics, something that only matters for this one ticket).
- no_meaningful_difference: the sent reply says essentially the same thing as the draft.

Only knowledge_correction may produce a proposal. When it does, also give:
- kind: 'amend' if this corrects or updates something already in the knowledge base below — then also give target_entry_ref (the heading or section it belongs under) and current_text_quote (the existing text there, copied from the knowledge base given to you, not paraphrased). Use 'new' if there is no existing entry for it — omit target_entry_ref and current_text_quote.
- proposed_text: a short, generic knowledge-base entry capturing the correction, written for future tickets, not this one. Never name the requester, their email address, or any detail that only matters to their specific ticket — redact it instead (e.g. "the requester's account" rather than their name). Base it only on what the agent's sent reply actually says; never invent beyond it. If the knowledge base is empty or not given, still look for a correction worth capturing, using kind 'new'.

For every other category, give only the category — no kind, target_entry_ref, current_text_quote or proposed_text.`

export const CLASSIFY_TOOL = {
  name: 'submit_classification',
  description: 'Submit the classification of the difference between the AI draft and the reply actually sent.',
  input_schema: {
    type: 'object',
    properties: {
      category: {
        type: 'string',
        enum: ['knowledge_correction', 'style', 'personalization', 'no_meaningful_difference'],
        description: 'Which of the four categories this difference falls into.',
      },
      kind: { type: 'string', enum: ['new', 'amend'], description: "Required if category is knowledge_correction." },
      target_entry_ref: { type: 'string', description: 'The KB heading/section this amends. Only with kind amend.' },
      current_text_quote: { type: 'string', description: 'The existing KB text being amended, copied from the knowledge base given to you. Only with kind amend.' },
      proposed_text: { type: 'string', description: 'The generic knowledge-base entry text. Required if category is knowledge_correction.' },
    },
    required: ['category'],
  },
}

export function buildClassifierUserMessage(input: ClassifyInput): string {
  const parts = [
    `Ticket subject: ${input.ticketSubject || '(no subject)'}`,
    `\nPublic thread so far (oldest first, ending with the agent's sent reply):\n\n${input.threadText}`,
    `\nThe AI's draft that was offered instead of the sent reply above:\n\n${input.aiDraftBody}`,
    `\nThe reply the agent actually sent (repeated here on its own for convenience):\n\n${input.sentReplyBody}`,
  ]
  if (input.deskKbContent) {
    parts.push(`\nThis desk's current knowledge base:\n\n${input.deskKbContent}`)
  } else {
    parts.push(`\nThis desk has no knowledge base content yet.`)
  }
  return parts.join('\n')
}

export interface ClassificationResult {
  category: 'knowledge_correction' | 'style' | 'personalization' | 'no_meaningful_difference'
  kind?: 'new' | 'amend'
  target_entry_ref?: string
  current_text_quote?: string
  proposed_text?: string
}

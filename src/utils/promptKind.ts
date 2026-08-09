export type PromptKind = 'new' | 'followup';

const FOLLOW_UP_START =
  /^(also|and\b|but\b|ok\b|okay\b|yes\b|yeah\b|yep\b|no\b|nope\b|thanks\b|thank you|please\b|make it|make this|make that|change\b|update\b|add\b|remove\b|delete\b|more\b|less\b|shorter|longer|simpler|expand\b|rewrite\b|rephrase\b|fix\b|improve\b|continue\b|go on|explain\b|why\b|how about|what about|can you|could you|would you|do that|do this|same but|instead\b|now\b|then\b|next\b)/i;

const FOLLOW_UP_REFERENCE =
  /\b(it|this|that|those|these|them|the above|previous|earlier|the last|same one|as before)\b/i;

/**
 * Detect whether a message is likely a new request or a chat follow-up.
 * Short topic prompts like "black holes" are NEW, not follow-ups.
 */
export function detectPromptKind(
  rawPrompt: string,
  explicitFollowUp?: boolean
): PromptKind {
  if (explicitFollowUp === true) return 'followup';
  if (explicitFollowUp === false) return 'new';

  const prompt = rawPrompt.trim();
  if (!prompt) return 'new';

  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  const looksShort = prompt.length <= 160 || wordCount <= 25;
  const startsLikeFollowUp = FOLLOW_UP_START.test(prompt);
  const hasReference = FOLLOW_UP_REFERENCE.test(prompt);

  // Only treat as follow-up when it clearly continues a prior turn.
  if (looksShort && (startsLikeFollowUp || hasReference)) {
    return 'followup';
  }

  return 'new';
}

/** Detect bad enhancer outputs that ask the user for clarification instead of directing the AI. */
export function looksLikeClarifyingQuestion(text: string): boolean {
  const t = text.trim();
  if (!t) return true;

  return (
    /^(could you|can you|would you|please )?(provide more|tell me more|give me more|share more|clarify|specify|what aspects|which aspects|what kind of|what type of|what exactly)/i.test(
      t
    ) ||
    /\b(more (information|details|context)|specify what|which aspect|what would you like)\b/i.test(t)
  );
}

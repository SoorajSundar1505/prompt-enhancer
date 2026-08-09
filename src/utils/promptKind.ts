export type PromptKind = 'new' | 'followup';

const FOLLOW_UP_START =
  /^(also|and\b|but\b|ok\b|okay\b|yes\b|yeah\b|yep\b|no\b|nope\b|thanks\b|thank you|please\b|make it|make this|make that|change\b|update\b|add\b|remove\b|delete\b|more\b|less\b|shorter|longer|simpler|simpler|expand\b|rewrite\b|rephrase\b|fix\b|improve\b|continue\b|go on|explain\b|why\b|how about|what about|can you|could you|would you|do that|do this|same but|instead\b|now\b|then\b|next\b)/i;

const FOLLOW_UP_REFERENCE =
  /\b(it|this|that|those|these|them|the above|previous|earlier|the last|same one|as before)\b/i;

/**
 * Detect whether a message is likely a new request or a chat follow-up.
 * Follow-ups should NOT be expanded into a brand-new standalone brief.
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

  if (looksShort && (startsLikeFollowUp || hasReference)) {
    return 'followup';
  }

  // Very short replies are almost always conversational follow-ups.
  if (wordCount <= 8 && prompt.length <= 60) {
    return 'followup';
  }

  return 'new';
}

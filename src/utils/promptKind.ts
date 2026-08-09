export type PromptKind = 'new' | 'followup';

const FOLLOW_UP_START =
  /^(also|and\b|but\b|ok\b|okay\b|yes\b|yeah\b|yep\b|no\b|nope\b|thanks\b|thank you|make it|make this|make that|change\b|update\b|add\b|remove\b|delete\b|more\b|less\b|shorter|longer|simpler|expand\b|rewrite\b|rephrase\b|fix\b|improve\b|continue\b|go on|instead\b|same but|do that|do this)/i;

const FOLLOW_UP_REFERENCE =
  /\b(it|this|that|those|these|them|the above|previous|earlier|the last|same one|as before)\b/i;

export function isLikelyFollowUpText(rawPrompt: string): boolean {
  const prompt = rawPrompt.trim();
  if (!prompt) return false;

  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  const looksShort = prompt.length <= 160 || wordCount <= 25;
  return looksShort && (FOLLOW_UP_START.test(prompt) || FOLLOW_UP_REFERENCE.test(prompt));
}

/**
 * Detect whether a message is a new request or a chat follow-up.
 * Short topics like "black holes" / "AI and Quantum" are NEW.
 */
export function detectPromptKind(
  rawPrompt: string,
  explicitFollowUp?: boolean
): PromptKind {
  // Client may say "this is message #2", but a new topic is still NEW.
  if (isLikelyFollowUpText(rawPrompt)) return 'followup';
  if (explicitFollowUp === false) return 'new';
  // Ignore explicitFollowUp=true when text looks like a fresh topic.
  return 'new';
}

/** Short noun/topic prompts we can enhance reliably without asking questions. */
export function isShortTopicPrompt(rawPrompt: string): boolean {
  const prompt = rawPrompt.trim();
  if (!prompt || isLikelyFollowUpText(prompt)) return false;

  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  return wordCount <= 8 && prompt.length <= 80 && !/[?]/.test(prompt);
}

export function buildDirectTopicPrompt(rawPrompt: string): string {
  const topic = rawPrompt.trim().replace(/[?.!]+$/g, '');
  return [
    `Give a clear, beginner-friendly overview of ${topic}.`,
    'Cover: what it is, why it matters, key concepts, and one simple example or analogy.',
    'Use short sections and plain language. Do not ask me clarifying questions — just teach the topic.',
  ].join(' ');
}

/** Detect bad enhancer outputs that ask the human for clarification. */
export function looksLikeClarifyingQuestion(text: string): boolean {
  const t = text.trim();
  if (!t) return true;

  return (
    /\b(what aspects|which aspects|what kind of|what type of|what exactly|are you interested|would you like|do you want|tell me more about what|provide more (information|details)|please specify|could you provide more|can you provide more)\b/i.test(
      t
    ) ||
    /\?$/.test(t) &&
      /\b(you|your)\b/i.test(t) &&
      /\b(interested|prefer|want|mean|specify|clarify|aspects|details)\b/i.test(t)
  );
}

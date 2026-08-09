export type PromptKind = 'new' | 'followup';

const FOLLOW_UP_START =
  /^(also|and\b|but\b|ok\b|okay\b|yes\b|yeah\b|yep\b|no\b|nope\b|thanks\b|thank you|make it|make this|make that|change\b|update\b|add\b|remove\b|delete\b|more\b|less\b|shorter|longer|simpler|expand\b|rewrite\b|rephrase\b|fix\b|improve\b|continue\b|go on|instead\b|same but|do that|do this)/i;

const FOLLOW_UP_REFERENCE =
  /\b(it|this|that|those|these|them|the above|previous|earlier|the last|same one|as before)\b/i;

export function isLikelyFollowUpText(rawPrompt: string): boolean {
  const prompt = rawPrompt.trim();
  if (!prompt) return false;

  // Long pasted docs are never follow-ups.
  if (prompt.length > 280) return false;

  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  const looksShort = prompt.length <= 160 || wordCount <= 25;
  return looksShort && (FOLLOW_UP_START.test(prompt) || FOLLOW_UP_REFERENCE.test(prompt));
}

export function detectPromptKind(
  rawPrompt: string,
  explicitFollowUp?: boolean
): PromptKind {
  if (isLikelyFollowUpText(rawPrompt)) return 'followup';
  if (explicitFollowUp === false) return 'new';
  return 'new';
}

/** True when the user pasted substantial source material (readme, article, notes). */
export function hasEmbeddedSource(rawPrompt: string): boolean {
  const prompt = rawPrompt.trim();
  if (prompt.length >= 400) return true;
  if (/^#{1,6}\s+\S+/m.test(prompt)) return true;
  if (/```[\s\S]*```/.test(prompt)) return true;
  if (/\b(readme\.md|package\.json|privacy\.html)\b/i.test(prompt) && prompt.length >= 200) {
    return true;
  }
  return false;
}

/** Enhanced prompt refers to source material but no longer includes it. */
export function looksLikeDroppedSource(rawPrompt: string, finalPrompt: string): boolean {
  if (!hasEmbeddedSource(rawPrompt)) return false;

  const final = finalPrompt.trim();
  // Final got much shorter than the pasted source → likely dropped.
  if (final.length < Math.min(500, rawPrompt.length * 0.35)) {
    return true;
  }

  const refersWithoutIncluding =
    /\b(provided|the following|attached|above|readme(\.md)?|source (material|content|text)|this (file|document|content))\b/i.test(
      final
    ) && !containsSubstantialOverlap(rawPrompt, final);

  return refersWithoutIncluding;
}

function containsSubstantialOverlap(raw: string, final: string): boolean {
  // Check a few distinctive chunks from the raw body appear in final.
  const lines = raw
    .split(/\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 40 && !/^(Look at|help me|create|write|based on)/i.test(l));

  const samples = lines.slice(0, 8);
  if (samples.length === 0) {
    // Fallback: first 80 chars of a mid section
    const mid = raw.slice(Math.floor(raw.length * 0.2), Math.floor(raw.length * 0.2) + 80);
    return mid.length > 20 && final.includes(mid.slice(0, 40));
  }

  let hits = 0;
  for (const line of samples) {
    const needle = line.slice(0, 48);
    if (needle.length >= 24 && final.includes(needle)) hits += 1;
  }
  return hits >= Math.min(2, samples.length);
}

export function looksLikeClarifyingQuestion(text: string): boolean {
  const t = text.trim();
  if (!t) return true;

  return (
    /\b(what aspects|which aspects|what kind of|what type of|what exactly|are you interested|would you like|do you want|tell me more about what|provide more (information|details)|please specify|could you provide more|can you provide more)\b/i.test(
      t
    ) ||
    (/\?$/.test(t) &&
      /\b(you|your)\b/i.test(t) &&
      /\b(interested|prefer|want|mean|specify|clarify|aspects|details)\b/i.test(t))
  );
}

/**
 * Rebuild a prompt that keeps the user's pasted source and adds a clear writing task.
 */
export function buildSourcePreservingPrompt(rawPrompt: string): string {
  const raw = rawPrompt.trim();
  const lines = raw.split(/\n/);
  let splitAt = 0;

  for (let i = 0; i < Math.min(lines.length, 8); i++) {
    const line = lines[i].trim();
    if (!line) continue;
    // Instruction-like opening lines before the pasted doc
    if (
      /^(look at|using|from|based on|help me|write|create|draft|make)\b/i.test(line) ||
      (/blog|medium|article|post|readme/i.test(line) && line.length < 160)
    ) {
      splitAt = i + 1;
      continue;
    }
    break;
  }

  const instruction = lines.slice(0, splitAt).join('\n').trim() ||
    'Write a clear, engaging Medium blog post from the source material below.';
  const source = lines.slice(splitAt).join('\n').trim() || raw;

  return [
    `${instruction.replace(/\s+$/, '')}`,
    '',
    'Requirements:',
    '- Compelling introduction and clear sections',
    '- Explain what the product does and why it matters for a broad tech audience',
    '- Include concrete examples from the source (flow, BYOK, supported apps)',
    '- Do not invent features that are not in the source',
    '- End with a short takeaway',
    '',
    'Use this source material (keep all important details):',
    '',
    source,
  ].join('\n');
}

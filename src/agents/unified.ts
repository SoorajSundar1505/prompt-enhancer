import { createOpenAIClient } from '../config/openai.js';
import type { AnalysisResult } from './analyzer.js';
import {
  buildSourcePreservingPrompt,
  hasEmbeddedSource,
  looksLikeClarifyingQuestion,
  looksLikeDroppedSource,
  type PromptKind,
} from '../utils/promptKind.js';

export interface UnifiedEnhancerInput {
  rawPrompt: string;
  openaiApiKey?: string;
  kind?: PromptKind;
}

export interface UnifiedEnhancerResult {
  analysis: AnalysisResult;
  finalPrompt: string;
}

const SHARED_OUTPUT_RULES = `
Critical rules for finalPrompt:
- finalPrompt is sent TO an AI assistant. It must request an answer or action.
- NEVER ask the human user questions.
- FORBIDDEN: clarifying questions, placeholders like [insert content here], {{content}}, TBD.
- If the user pasted source material (README, article, notes, code), you MUST keep that full source inside finalPrompt.
- NEVER replace pasted content with vague references like "the provided readme.md", "the following content", or "review the attached file" without including the actual text.
- Do NOT always start with the same canned opener.
- Put uncertainties only in analysis.missingInformation.
`;

const NEW_PROMPT_SYSTEM = `
You are an expert Prompt Enhancer.

Turn the user's input into a natural, answer-ready prompt for ChatGPT/Claude/Gemini.

${SHARED_OUTPUT_RULES}

When the user includes a task + pasted document:
1. Keep a clear task instruction at the top (audience, tone, structure).
2. Then include the full pasted source under a heading like "Source material:".
3. Improve clarity of the task — do not summarize away the source.

Short vague prompts (no pasted doc) can be expanded with sensible defaults.

BAD:
- "Review the provided readme.md and help me draft a Medium blog post..."  (source missing)
- "Create a blog post based on the following content: [insert content here]"

GOOD:
- Task instructions for a Medium post, then the full README text included underneath.

Return JSON:
{
  "analysis": {
    "intent": "string",
    "missingInformation": ["string"],
    "ambiguities": ["string"]
  },
  "finalPrompt": "string"
}
`;

const FOLLOW_UP_SYSTEM = `
You are an expert Prompt Enhancer for FOLLOW-UP chat messages.
Lightly clarify only. Do not invent a new brief. Do not drop prior pasted content if present.

${SHARED_OUTPUT_RULES}

Return JSON:
{
  "analysis": {
    "intent": "string",
    "missingInformation": ["string"],
    "ambiguities": ["string"]
  },
  "finalPrompt": "string"
}
`;

function containsPlaceholder(text: string): boolean {
  return (
    /\[[^\]]*(insert|content|topic|text|name|here|placeholder|your |title|body)[^\]]*\]/i.test(
      text
    ) ||
    /\{\{[^}]+\}\}/.test(text) ||
    /<[^>]*(insert|content|topic|placeholder|your)[^>]*>/i.test(text) ||
    /\b(TBD|TODO|lorem ipsum)\b/i.test(text)
  );
}

function sanitizeFinalPrompt(kind: PromptKind, raw: string, candidate: string): string {
  let finalPrompt = candidate.trim();

  if (kind === 'followup' && finalPrompt.length > Math.max(280, raw.length * 3)) {
    return raw;
  }

  if (
    looksLikeClarifyingQuestion(finalPrompt) ||
    containsPlaceholder(finalPrompt) ||
    looksLikeDroppedSource(raw, finalPrompt)
  ) {
    if (hasEmbeddedSource(raw)) {
      return buildSourcePreservingPrompt(raw);
    }
    return raw;
  }

  finalPrompt = finalPrompt.replace(
    /^give a clear, beginner-friendly overview of\s+/i,
    'Explain '
  );

  return finalPrompt;
}

export async function enhancePromptUnified(
  input: UnifiedEnhancerInput
): Promise<UnifiedEnhancerResult> {
  const kind = input.kind ?? 'new';
  const raw = input.rawPrompt.trim();

  // For large pasted docs, prefer a deterministic preserve wrapper to avoid
  // the model dropping the source body.
  if (kind === 'new' && hasEmbeddedSource(raw) && raw.length >= 800) {
    return {
      analysis: {
        intent: 'Create output from user-provided source material',
        missingInformation: [],
        ambiguities: [],
      },
      finalPrompt: buildSourcePreservingPrompt(raw),
    };
  }

  const client = createOpenAIClient(input.openaiApiKey);

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: kind === 'followup' ? FOLLOW_UP_SYSTEM : NEW_PROMPT_SYSTEM,
      },
      {
        role: 'user',
        content:
          kind === 'followup'
            ? `Follow-up for the AI:\n${raw}`
            : hasEmbeddedSource(raw)
              ? `The user pasted source material with a task. Improve the task instructions but KEEP the full source text inside finalPrompt.\n\n---\n${raw}\n---`
              : `Raw Prompt:\n${raw}\n\nReturn a natural answer-ready prompt. Never drop user content. Never use placeholders.`,
      },
    ],
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content;
  if (!content) {
    throw new Error('Unified enhancer returned an empty response.');
  }

  const parsed = JSON.parse(content) as UnifiedEnhancerResult;
  if (!parsed.finalPrompt || !parsed.analysis?.intent) {
    throw new Error('Unified enhancer returned an incomplete response.');
  }

  return {
    analysis: {
      intent: parsed.analysis.intent,
      missingInformation: parsed.analysis.missingInformation ?? [],
      ambiguities: parsed.analysis.ambiguities ?? [],
    },
    finalPrompt: sanitizeFinalPrompt(kind, raw, parsed.finalPrompt),
  };
}

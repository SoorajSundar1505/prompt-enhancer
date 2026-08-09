import { createOpenAIClient } from '../config/openai.js';
import type { AnalysisResult } from './analyzer.js';
import type { PromptKind } from '../utils/promptKind.js';

export interface UnifiedEnhancerInput {
  rawPrompt: string;
  openaiApiKey?: string;
  kind?: PromptKind;
}

export interface UnifiedEnhancerResult {
  analysis: AnalysisResult;
  finalPrompt: string;
}

const NEW_PROMPT_SYSTEM = `
You are an expert Prompt Enhancer for any topic (travel, writing, learning, work, cooking, coding, everyday questions, etc.).

This message is a NEW standalone request (start of a task/conversation).

In ONE response:
1. Analyze intent, missing information, ambiguities.
2. Produce a polished enhanced prompt.

Rules:
- Preserve the user's true intent.
- Do NOT assume software/tech unless clearly technical.
- Fill gaps with sensible topic-appropriate defaults.
- Keep clear, concise, actionable — no fluff.
- Use light structure only when helpful.

Return strictly JSON:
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
You are an expert Prompt Enhancer for ongoing chat conversations.

This message is a FOLLOW-UP in an existing chat (not a brand-new task).

Your job is ONLY to lightly clarify the follow-up instruction while preserving conversational continuity.

Hard rules:
- Do NOT invent a new trip, product, app, audience, tech stack, or full project brief.
- Do NOT rewrite this into a standalone "Context / Objective / Requirements" document.
- Do NOT replace pronouns like "it", "this", "that" with guessed nouns unless the user already named them in THIS message.
- Keep the meaning tightly tied to the previous conversation the chat model already has.
- Prefer staying close to the user's wording.
- If the follow-up is already clear, return it almost unchanged (minor grammar/clarity only).
- Keep it short.

Return strictly JSON:
{
  "analysis": {
    "intent": "string",
    "missingInformation": ["string"],
    "ambiguities": ["string"]
  },
  "finalPrompt": "string"
}
`;

export async function enhancePromptUnified(
  input: UnifiedEnhancerInput
): Promise<UnifiedEnhancerResult> {
  const kind = input.kind ?? 'new';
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
            ? `Follow-up message in an existing chat:\n"${input.rawPrompt}"\n\nReturn a lightly clarified follow-up only. Do not invent a new standalone task.`
            : `Raw Prompt: "${input.rawPrompt}"`,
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

  // Safety net: never let follow-ups balloon into long invented briefs.
  let finalPrompt = parsed.finalPrompt.trim();
  if (kind === 'followup' && finalPrompt.length > Math.max(280, input.rawPrompt.length * 3)) {
    finalPrompt = input.rawPrompt.trim();
  }

  return {
    analysis: {
      intent: parsed.analysis.intent,
      missingInformation: parsed.analysis.missingInformation ?? [],
      ambiguities: parsed.analysis.ambiguities ?? [],
    },
    finalPrompt,
  };
}

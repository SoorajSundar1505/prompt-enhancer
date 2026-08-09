import { createOpenAIClient } from '../config/openai.js';
import type { AnalysisResult } from './analyzer.js';
import {
  looksLikeClarifyingQuestion,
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
Critical output rules for finalPrompt:
- finalPrompt is a message the USER will send TO an AI chat (ChatGPT/Claude/Gemini).
- It must ask the AI to ANSWER or DO the task — never ask the human user for clarification.
- FORBIDDEN openings/styles: "Could you provide more information...", "What aspects would you like...", "Please specify...", "Tell me more about what you want...".
- If the user input is short (e.g. "black holes", "AI"), expand into a direct request for a helpful explanation/overview with sensible defaults (audience: general learner, clear structure, examples).
- Missing details go into analysis.missingInformation — do NOT turn them into questions inside finalPrompt.
`;

const NEW_PROMPT_SYSTEM = `
You are an expert Prompt Enhancer for any topic (travel, writing, learning, work, cooking, coding, everyday questions, etc.).

This message is a NEW standalone request.

In ONE response:
1. Analyze intent, missing information, ambiguities.
2. Produce a polished enhanced prompt in finalPrompt.

Rules:
- Preserve the user's true intent.
- Do NOT assume software/tech unless clearly technical.
- Fill gaps with sensible defaults so the AI can answer immediately.
- Keep clear, concise, actionable — no fluff.
- Use light structure only when helpful.

${SHARED_OUTPUT_RULES}

Good example:
Raw: "black holes"
finalPrompt: "Explain black holes in clear, beginner-friendly language. Cover what they are, how they form, event horizons, and one simple analogy. Use short sections and avoid heavy math."

Bad example (never do this):
finalPrompt: "Could you provide more information about black holes?"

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

This message is a FOLLOW-UP in an existing chat.

Lightly clarify the follow-up while preserving continuity with the prior chat.

Hard rules:
- Do NOT invent a brand-new standalone project brief.
- Do NOT ask the human for more details.
- Keep it as an instruction/question TO the AI about the ongoing topic.
- Prefer staying close to the user's wording.
- If already clear, return nearly unchanged.

${SHARED_OUTPUT_RULES}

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

function fallbackDirectPrompt(rawPrompt: string): string {
  const topic = rawPrompt.trim().replace(/[?.!]+$/g, '');
  return `Explain ${topic} clearly for a general audience. Cover the key ideas, why it matters, and a simple example or analogy. Use short sections and plain language.`;
}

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
            ? `Follow-up message in an existing chat:\n"${input.rawPrompt}"\n\nReturn a lightly clarified instruction for the AI. Do not ask the human clarifying questions.`
            : `Raw Prompt: "${input.rawPrompt}"\n\nReturn an answer-ready prompt for the AI. Do not ask the human clarifying questions.`,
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

  let finalPrompt = parsed.finalPrompt.trim();

  if (kind === 'followup' && finalPrompt.length > Math.max(280, input.rawPrompt.length * 3)) {
    finalPrompt = input.rawPrompt.trim();
  }

  if (looksLikeClarifyingQuestion(finalPrompt)) {
    finalPrompt =
      kind === 'followup' ? input.rawPrompt.trim() : fallbackDirectPrompt(input.rawPrompt);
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

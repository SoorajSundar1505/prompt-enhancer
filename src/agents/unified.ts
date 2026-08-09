import { createOpenAIClient } from '../config/openai.js';
import type { AnalysisResult } from './analyzer.js';
import {
  buildDirectTopicPrompt,
  isShortTopicPrompt,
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
Critical rules for finalPrompt:
- finalPrompt is sent TO an AI assistant. It must request an answer or action.
- NEVER ask the human user questions.
- FORBIDDEN phrases: "What aspects...", "Are you interested in...", "Would you like...", "Could you provide more...", "Please specify...", "Tell me more about what you want".
- If input is a short topic, produce a direct teaching/overview request with sensible defaults.
- Put uncertainties only in analysis.missingInformation — never inside finalPrompt as questions to the user.
`;

const NEW_PROMPT_SYSTEM = `
You are an expert Prompt Enhancer.

This is a NEW standalone request.

Produce an answer-ready prompt the user can send to ChatGPT/Claude/Gemini.

${SHARED_OUTPUT_RULES}

Good:
Raw: "AI and Quantum"
finalPrompt: "Give a clear beginner-friendly overview of AI and quantum computing, how they relate, key ideas, and one simple example. Use short sections. Do not ask clarifying questions."

Bad:
finalPrompt: "What aspects of AI and Quantum are you interested in discussing?"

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

Lightly clarify the follow-up as an instruction to the AI. Keep continuity. Do not invent a new project brief.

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

export async function enhancePromptUnified(
  input: UnifiedEnhancerInput
): Promise<UnifiedEnhancerResult> {
  const kind = input.kind ?? 'new';
  const raw = input.rawPrompt.trim();

  // Deterministic path for short topics — avoids clarifying-question hallucinations.
  if (kind === 'new' && isShortTopicPrompt(raw)) {
    return {
      analysis: {
        intent: `Learn about or explore: ${raw}`,
        missingInformation: ['Preferred depth/audience not specified'],
        ambiguities: [],
      },
      finalPrompt: buildDirectTopicPrompt(raw),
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
            ? `Follow-up for the AI (not a question to the human):\n"${raw}"`
            : `Raw Prompt: "${raw}"\n\nReturn an answer-ready prompt. Never ask the human clarifying questions.`,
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

  if (kind === 'followup' && finalPrompt.length > Math.max(280, raw.length * 3)) {
    finalPrompt = raw;
  }

  if (looksLikeClarifyingQuestion(finalPrompt)) {
    finalPrompt = kind === 'followup' ? raw : buildDirectTopicPrompt(raw);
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

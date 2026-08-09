import { createOpenAIClient } from '../config/openai.js';
import type { AnalysisResult } from './analyzer.js';

export interface UnifiedEnhancerInput {
  rawPrompt: string;
  openaiApiKey?: string;
}

export interface UnifiedEnhancerResult {
  analysis: AnalysisResult;
  finalPrompt: string;
}

const UNIFIED_SYSTEM_PROMPT = `
You are an expert Prompt Enhancer for any topic (travel, writing, learning, work, cooking, coding, everyday questions, etc.).

In ONE response, do all of the following:
1. Analyze the raw prompt: intent, missing information, ambiguities.
2. Produce a polished, ready-to-send enhanced prompt for ChatGPT / Claude / Gemini / Cursor.

Rules:
- Preserve the user's true intent.
- Do NOT assume the topic is software/tech unless it clearly is.
- Fill gaps with sensible, topic-appropriate defaults instead of asking many clarifying questions when the user likely wants a direct answer.
- Keep the final prompt clear, concise, and actionable — no fluff.
- Match depth to the request: short for simple questions, more structured for complex ones.
- Prefer natural language. Use light structure (Context / Objective / Preferences / Expected Output) only when helpful.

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
  const client = createOpenAIClient(input.openaiApiKey);

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: UNIFIED_SYSTEM_PROMPT },
      { role: 'user', content: `Raw Prompt: "${input.rawPrompt}"` },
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
    finalPrompt: parsed.finalPrompt,
  };
}

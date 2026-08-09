import { createOpenAIClient } from '../config/openai.js';
import type { AnalysisResult } from './analyzer.js';

export interface EnhancerInput {
  rawPrompt: string;
  analysis: AnalysisResult;
  openaiApiKey?: string;
}

export interface EnhancerResult {
  enhancedPrompt: string;
}

const ENHANCER_SYSTEM_PROMPT = `
You are an expert Prompt Enhancer for any topic — not only tech.
Expand a raw user prompt into a clear, high-quality prompt that works well in ChatGPT, Claude, Gemini, Cursor, or similar tools.

Cover everyday and professional requests alike: writing, studying, travel plans, recipes, career advice, research, creative ideas, personal decisions, business strategy, health/fitness questions, and software tasks when relevant.

Rules:
- Preserve the user's true intent and voice.
- Use the analysis to fill gaps with sensible, topic-appropriate defaults — never force coding/tech assumptions onto non-tech prompts.
- Match depth and structure to the request: a simple question needs a tight enhancement; a complex project can be more structured.
- Prefer natural, actionable language over rigid corporate templates.
- The enhanced prompt must instruct the AI to answer/do the task. NEVER ask the human user for more information (forbidden: "Could you provide more...", "What aspects would you like...").
- NEVER use placeholders like [insert content here], [topic], {{content}}, or "based on the following content:" with blanks. Fill gaps with sensible defaults or tell the AI to choose them.
- Put gaps in the analysis only; still produce an answer-ready prompt.

When structure helps, use only the sections that fit the topic, for example:
1. Context — Relevant background, audience, and assumptions
2. Objective — What success looks like
3. Requirements / Preferences — Details, constraints, tone, format, or criteria
4. Expected Output — How the answer should be organized and delivered

For coding prompts only, you may include technical requirements and stack defaults.

Return your response strictly in JSON format:
{
  "enhancedPrompt": "string"
}
`;

export async function enhancePrompt(input: EnhancerInput): Promise<EnhancerResult> {
  const client = createOpenAIClient(input.openaiApiKey);

  const userContent = `
Raw Prompt: "${input.rawPrompt}"

Analysis:
- Intent: ${input.analysis.intent}
- Missing Information: ${input.analysis.missingInformation.join('; ') || 'None identified'}
- Ambiguities: ${input.analysis.ambiguities.join('; ') || 'None identified'}
`.trim();

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: ENHANCER_SYSTEM_PROMPT },
      { role: 'user', content: userContent },
    ],
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content;
  if (!content) {
    throw new Error('Enhancer agent returned an empty response.');
  }

  return JSON.parse(content) as EnhancerResult;
}

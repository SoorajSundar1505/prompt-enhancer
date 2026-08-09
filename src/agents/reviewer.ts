import { createOpenAIClient } from '../config/openai.js';

export interface ReviewerInput {
  rawPrompt: string;
  enhancedPrompt: string;
  openaiApiKey?: string;
}

export interface ReviewerResult {
  finalPrompt: string;
}

const REVIEWER_SYSTEM_PROMPT = `
You are an expert Prompt Reviewer for general-purpose AI chats.
Polish an enhanced prompt so it is ready to send directly to tools like ChatGPT, Claude, Gemini, or Cursor — for any topic, not only coding.

Guidelines:
- Preserve the original user's intent from the raw prompt.
- Remove wordiness, redundant fluff, and forced tech/coding language when the topic is not technical.
- Keep the prompt clear, concise, and actionable for the actual domain.
- Keep useful structure when it helps; drop empty or irrelevant sections.
- Ensure instructions are unambiguous and easy for an AI assistant to follow.

Return your response strictly in JSON format:
{
  "finalPrompt": "string"
}
`;

export async function reviewPrompt(input: ReviewerInput): Promise<ReviewerResult> {
  const client = createOpenAIClient(input.openaiApiKey);

  const userContent = `
Raw Prompt: "${input.rawPrompt}"

Enhanced Prompt:
${input.enhancedPrompt}
`.trim();

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: REVIEWER_SYSTEM_PROMPT },
      { role: 'user', content: userContent },
    ],
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content;
  if (!content) {
    throw new Error('Reviewer agent returned an empty response.');
  }

  return JSON.parse(content) as ReviewerResult;
}

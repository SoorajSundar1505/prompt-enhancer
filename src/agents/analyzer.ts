import { createOpenAIClient } from '../config/openai.js';

export interface AnalyzerInput {
  rawPrompt: string;
  openaiApiKey?: string;
}

export interface AnalysisResult {
  intent: string;
  missingInformation: string[];
  ambiguities: string[];
}

const ANALYZER_SYSTEM_PROMPT = `
You are an expert Prompt Analyzer for any kind of user request.
Prompts may be about anything: coding, writing, learning, travel, health, business, cooking, creative work, research, everyday advice, and more. Do NOT assume the topic is software or technology.

Analyze the prompt for:
1. Core Intent: What is the user trying to learn, create, decide, understand, or achieve?
2. Missing Information: What audience, constraints, preferences, format, tone, location, timeline, or other key details would improve the answer?
3. Ambiguities: What terms or instructions could be interpreted in multiple ways?

Keep missingInformation and ambiguities relevant to the actual topic. Do not invent tech-stack gaps unless the prompt is clearly technical.

Return your response strictly in JSON format with the following keys:
{
  "intent": "string",
  "missingInformation": ["string"],
  "ambiguities": ["string"]
}
`;

export async function analyzePrompt(input: AnalyzerInput): Promise<AnalysisResult> {
  const client = createOpenAIClient(input.openaiApiKey);

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: ANALYZER_SYSTEM_PROMPT },
      { role: 'user', content: `Raw Prompt: "${input.rawPrompt}"` },
    ],
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content;
  if (!content) {
    throw new Error('Analyzer agent returned an empty response.');
  }

  return JSON.parse(content) as AnalysisResult;
}

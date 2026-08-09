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
Critical rules for finalPrompt:
- finalPrompt is sent TO an AI assistant. It must request an answer or action.
- NEVER ask the human user questions.
- FORBIDDEN phrases: "What aspects...", "Are you interested in...", "Would you like...", "Could you provide more...", "Please specify...".
- NEVER use placeholders or blanks for the user to fill in later.
  Forbidden examples: [insert content here], [topic], [your text], [NAME], {{content}}, <insert here>, "based on the following content:" with nothing real after it, "TODO", "TBD".
- If details are missing, invent sensible defaults or tell the AI to choose reasonable ones — still produce a complete, usable prompt.
- Do NOT always start with the same opener (avoid repeating "Give a clear, beginner-friendly overview...").
- Vary wording to match the user's topic and tone. Be natural.
- Put uncertainties only in analysis.missingInformation — never as questions or placeholders inside finalPrompt.
`;

const NEW_PROMPT_SYSTEM = `
You are an expert Prompt Enhancer.

This is a NEW standalone request.
Turn the user's short or vague input into a natural, answer-ready prompt for ChatGPT/Claude/Gemini.

${SHARED_OUTPUT_RULES}

Style guidance:
- Match the user's energy: casual topic → natural request; technical topic → more precise ask.
- Keep it concise. Don't over-template every prompt the same way.

Examples of GOOD variety (do not copy verbatim every time):
- Raw "black holes" → "Explain black holes: how they form, what an event horizon is, and one simple analogy. Keep it clear and avoid heavy math."
- Raw "AI and Quantum" → "Compare AI and quantum computing: what each is, where they overlap, and one practical implication. Short sections, plain language."
- Raw "plan a Goa trip" → "Plan a 3-day Goa trip on a moderate budget with day-by-day suggestions for stay, food, and activities."
- Raw "write a medium blog post" → "Write a Medium-style blog post on a timely, broadly interesting topic you choose (for example productivity or everyday AI). Use a hook intro, clear sections, concrete examples, and a short takeaway. Aim for about 800–1200 words, engaging and accessible."

BAD:
- "What aspects of AI and Quantum are you interested in discussing?"
- "Create a Medium blog post based on the following content: [insert content here]..."
- Always using "Give a clear, beginner-friendly overview of X..."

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

function containsPlaceholder(text: string): boolean {
  return (
    /\[[^\]]*(insert|content|topic|text|name|here|placeholder|your |title|body)[^\]]*\]/i.test(
      text
    ) ||
    /\{\{[^}]+\}\}/.test(text) ||
    /<[^>]*(insert|content|topic|placeholder|your)[^>]*>/i.test(text) ||
    /\b(TBD|TODO|lorem ipsum)\b/i.test(text) ||
    /based on the following content:\s*$/i.test(text.trim())
  );
}

function sanitizeFinalPrompt(kind: PromptKind, raw: string, candidate: string): string {
  let finalPrompt = candidate.trim();

  if (kind === 'followup' && finalPrompt.length > Math.max(280, raw.length * 3)) {
    return raw;
  }

  if (looksLikeClarifyingQuestion(finalPrompt) || containsPlaceholder(finalPrompt)) {
    return kind === 'followup' ? raw : raw;
  }

  // Strip the old canned opener if the model still emits it.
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
            : `Raw Prompt: "${raw}"\n\nReturn a natural answer-ready prompt. Vary the wording. Never ask the human clarifying questions. Never use placeholders like [insert content here]. Do not default to "beginner-friendly overview".`,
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

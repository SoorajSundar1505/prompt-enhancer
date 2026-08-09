import { analyzePrompt, type AnalysisResult } from '../agents/analyzer.js';
import { enhancePrompt } from '../agents/enhancer.js';
import { reviewPrompt } from '../agents/reviewer.js';
import { enhancePromptUnified } from '../agents/unified.js';
import { detectPromptKind, type PromptKind } from '../utils/promptKind.js';
import {
  forwardToProvider,
  type ChatProvider,
  type ForwardResult,
} from '../services/chat.js';

export type PipelineMode = 'single' | 'multi';

export interface OrchestratorInput {
  rawPrompt: string;
  /** Override env PIPELINE_MODE. Default: single (1 LLM call). */
  mode?: PipelineMode;
  /** User-provided OpenAI key (BYOK). Falls back to server OPENAI_API_KEY. */
  openaiApiKey?: string;
  /** Explicit follow-up flag from the client (e.g. 2nd+ message in a tab). */
  isFollowUp?: boolean;
}

export interface OrchestratorResult {
  originalPrompt: string;
  finalPrompt: string;
  analysis: AnalysisResult;
  enhancedPrompt: string;
  llmCalls: number;
  mode: PipelineMode;
  kind: PromptKind;
}

export interface AutoForwardInput extends OrchestratorInput {
  provider?: ChatProvider;
  model?: string;
}

export interface AutoForwardResult extends OrchestratorResult, ForwardResult {}

function resolveMode(mode?: PipelineMode): PipelineMode {
  if (mode === 'single' || mode === 'multi') return mode;
  const fromEnv = process.env.PIPELINE_MODE?.toLowerCase();
  return fromEnv === 'multi' ? 'multi' : 'single';
}

async function runSinglePass(
  rawPrompt: string,
  openaiApiKey: string | undefined,
  kind: PromptKind
): Promise<Omit<OrchestratorResult, 'kind'>> {
  console.log(`[Pipeline] Mode: single | kind: ${kind}`);
  console.log(`[Pipeline] Original prompt: "${rawPrompt}"`);

  const { analysis, finalPrompt } = await enhancePromptUnified({
    rawPrompt,
    openaiApiKey,
    kind,
  });
  console.log('[Pipeline] Analysis + final prompt ready in one call.');

  return {
    originalPrompt: rawPrompt,
    finalPrompt,
    analysis,
    enhancedPrompt: finalPrompt,
    llmCalls: 1,
    mode: 'single',
  };
}

async function runMultiPass(
  rawPrompt: string,
  openaiApiKey: string | undefined,
  kind: PromptKind
): Promise<Omit<OrchestratorResult, 'kind'>> {
  // Follow-ups should never run the heavy 3-stage expansion (handled upstream as passthrough).
  if (kind === 'followup') {
    return {
      originalPrompt: rawPrompt,
      finalPrompt: rawPrompt,
      analysis: {
        intent: 'Conversational follow-up',
        missingInformation: [],
        ambiguities: [],
      },
      enhancedPrompt: rawPrompt,
      llmCalls: 0,
      mode: 'multi',
    };
  }

  console.log('[Pipeline] Mode: multi (3 LLM calls)');
  console.log(`[Pipeline] Original prompt: "${rawPrompt}"`);

  console.log('[Pipeline] Stage 1/3: Analyzing prompt...');
  const analysis = await analyzePrompt({ rawPrompt, openaiApiKey });
  console.log('[Pipeline] Analysis complete:', JSON.stringify(analysis, null, 2));

  console.log('[Pipeline] Stage 2/3: Enhancing prompt...');
  const { enhancedPrompt } = await enhancePrompt({
    rawPrompt,
    analysis,
    openaiApiKey,
  });
  console.log('[Pipeline] Enhanced prompt generated.');

  console.log('[Pipeline] Stage 3/3: Reviewing and polishing prompt...');
  const { finalPrompt } = await reviewPrompt({
    rawPrompt,
    enhancedPrompt,
    openaiApiKey,
  });
  console.log('[Pipeline] Final prompt ready.');

  return {
    originalPrompt: rawPrompt,
    finalPrompt,
    analysis,
    enhancedPrompt,
    llmCalls: 3,
    mode: 'multi',
  };
}

export async function runEnhancementPipeline(
  input: OrchestratorInput
): Promise<OrchestratorResult> {
  const mode = resolveMode(input.mode);
  const kind = detectPromptKind(input.rawPrompt, input.isFollowUp);

  // Follow-ups pass through unchanged — rewriting them confuses the chat thread.
  if (kind === 'followup') {
    console.log('[Pipeline] Follow-up detected — skipping enhance (passthrough).');
    return {
      originalPrompt: input.rawPrompt,
      finalPrompt: input.rawPrompt,
      analysis: {
        intent: 'Conversational follow-up',
        missingInformation: [],
        ambiguities: [],
      },
      enhancedPrompt: input.rawPrompt,
      llmCalls: 0,
      mode,
      kind,
    };
  }

  const result =
    mode === 'multi'
      ? await runMultiPass(input.rawPrompt, input.openaiApiKey, kind)
      : await runSinglePass(input.rawPrompt, input.openaiApiKey, kind);

  console.log(`[Pipeline] Complete — kind=${kind}, ${result.llmCalls} LLM call(s).`);
  return { ...result, kind };
}

export async function runEnhancementAndForward(
  input: AutoForwardInput
): Promise<AutoForwardResult> {
  const provider = input.provider ?? 'openai';
  const pipelineResult = await runEnhancementPipeline(input);

  console.log(`[Pipeline] Forwarding to ${provider}...`);
  const forwardResult = await forwardToProvider(provider, {
    prompt: pipelineResult.finalPrompt,
    model: input.model,
    openaiApiKey: input.openaiApiKey,
  });

  if (forwardResult.forwarded) {
    console.log(`[Pipeline] ${provider} response received.`);
  } else {
    console.log(`[Pipeline] Enhanced prompt ready for ${provider} (client-side injection).`);
  }

  return {
    ...pipelineResult,
    ...forwardResult,
  };
}

import { analyzePrompt, type AnalysisResult } from '../agents/analyzer.js';
import { enhancePrompt } from '../agents/enhancer.js';
import { reviewPrompt } from '../agents/reviewer.js';
import { enhancePromptUnified } from '../agents/unified.js';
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
}

export interface OrchestratorResult {
  originalPrompt: string;
  finalPrompt: string;
  analysis: AnalysisResult;
  enhancedPrompt: string;
  llmCalls: number;
  mode: PipelineMode;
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
  openaiApiKey?: string
): Promise<OrchestratorResult> {
  console.log('[Pipeline] Mode: single (1 LLM call)');
  console.log(`[Pipeline] Original prompt: "${rawPrompt}"`);

  const { analysis, finalPrompt } = await enhancePromptUnified({
    rawPrompt,
    openaiApiKey,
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
  openaiApiKey?: string
): Promise<OrchestratorResult> {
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
  const result =
    mode === 'multi'
      ? await runMultiPass(input.rawPrompt, input.openaiApiKey)
      : await runSinglePass(input.rawPrompt, input.openaiApiKey);

  console.log(`[Pipeline] Complete — ${result.llmCalls} LLM call(s).`);
  return result;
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

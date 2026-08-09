import express, { Request, Response } from 'express';
import { openai } from './config/openai.js';
import { analyzePrompt } from './agents/analyzer.js';
import { runEnhancementPipeline, runEnhancementAndForward } from './orchestrator/index.js';
import { isChatProvider, listProviders } from './services/chat.js';

const app = express();
const port = process.env.PORT || 3000;

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }

  next();
});

app.use(express.json());

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', message: 'Prompt enhancer is running' });
});

app.get('/api/providers', (_req: Request, res: Response) => {
  res.json({ providers: listProviders() });
});

app.post('/test-analyzer', async (req: Request, res: Response) => {
  try {
    const { prompt } = req.body;

    if (!prompt) {
      res.status(400).json({ error: 'Prompt should be given' });
      return;
    }

    const result = await analyzePrompt({ rawPrompt: prompt });
    res.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

function buildForwardResponse(result: Awaited<ReturnType<typeof runEnhancementAndForward>>) {
  return {
    originalPrompt: result.originalPrompt,
    finalPrompt: result.finalPrompt,
    analysis: result.analysis,
    provider: result.provider,
    model: result.model,
    forwarded: result.forwarded,
    chatResponse: result.chatResponse,
  };
}

async function handleEnhanceAndForward(req: Request, res: Response) {
  try {
    const { prompt, provider = 'openai', model } = req.body;

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      res.status(400).json({ error: 'Missing or invalid "prompt" field. Expected a non-empty string.' });
      return;
    }

    if (typeof provider !== 'string' || !isChatProvider(provider)) {
      res.status(400).json({
        error: 'Invalid "provider". Supported: openai, anthropic, google, cursor.',
      });
      return;
    }

    const result = await runEnhancementAndForward({
      rawPrompt: prompt.trim(),
      provider,
      model: typeof model === 'string' ? model : undefined,
    });

    res.json(buildForwardResponse(result));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[API] enhance-and-forward failed:', message);
    res.status(500).json({ error: message });
  }
}

// Primary endpoint — works for all chat apps
app.post('/api/enhance-and-forward', handleEnhanceAndForward);

// Backward-compatible alias (defaults to openai)
app.post('/api/enhance-and-chat', handleEnhanceAndForward);

app.post('/api/enhance', async (req: Request, res: Response) => {
  try {
    const { prompt, mode } = req.body;

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      res.status(400).json({ error: 'Missing or invalid "prompt" field. Expected a non-empty string.' });
      return;
    }

    const pipelineMode = mode === 'multi' || mode === 'single' ? mode : undefined;
    const result = await runEnhancementPipeline({
      rawPrompt: prompt.trim(),
      mode: pipelineMode,
    });

    res.json({
      originalPrompt: result.originalPrompt,
      finalPrompt: result.finalPrompt,
      analysis: result.analysis,
      llmCalls: result.llmCalls,
      mode: result.mode,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[API] /api/enhance failed:', message);
    res.status(500).json({ error: message });
  }
});

app.listen(port, async () => {
  console.log(`Server is running on http://localhost:${port}`);

  try {
    const models = await openai.models.list();
    console.log(`OpenAI API connected successfully! ${models.data.length} models available.`);
  } catch {
    console.error('Failed to connect to OpenAI API.');
  }
});

import express, { Request, Response } from 'express';
import { openai } from './config/openai.js';
import { analyzePrompt } from './agents/analyzer.js';
import { runEnhancementPipeline, runEnhancementAndForward } from './orchestrator/index.js';
import { isChatProvider, listProviders } from './services/chat.js';

const app = express();
const port = process.env.PORT || 3000;

function extractOpenAIApiKey(req: Request): string | undefined {
  const headerKey = req.header('x-openai-api-key')?.trim();
  if (headerKey) return headerKey;

  const auth = req.header('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }

  const bodyKey = req.body?.openaiApiKey;
  if (typeof bodyKey === 'string' && bodyKey.trim()) {
    return bodyKey.trim();
  }

  return undefined;
}

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, x-openai-api-key'
  );

  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }

  next();
});

app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'OK',
    message: 'Prompt enhancer is running',
    byok: true,
    serverKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
  });
});

app.get('/api/providers', (_req: Request, res: Response) => {
  res.json({ providers: listProviders() });
});

app.post('/test-analyzer', async (req: Request, res: Response) => {
  try {
    const { prompt } = req.body;
    const openaiApiKey = extractOpenAIApiKey(req);

    if (!prompt) {
      res.status(400).json({ error: 'Prompt should be given' });
      return;
    }

    const result = await analyzePrompt({ rawPrompt: prompt, openaiApiKey });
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
    const openaiApiKey = extractOpenAIApiKey(req);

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
      openaiApiKey,
    });

    res.json(buildForwardResponse(result));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[API] enhance-and-forward failed:', message);
    res.status(500).json({ error: message });
  }
}

app.post('/api/enhance-and-forward', handleEnhanceAndForward);
app.post('/api/enhance-and-chat', handleEnhanceAndForward);

app.post('/api/enhance', async (req: Request, res: Response) => {
  try {
    const { prompt, mode, isFollowUp } = req.body;
    const openaiApiKey = extractOpenAIApiKey(req);

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      res.status(400).json({ error: 'Missing or invalid "prompt" field. Expected a non-empty string.' });
      return;
    }

    if (!openaiApiKey && !process.env.OPENAI_API_KEY) {
      res.status(401).json({
        error:
          'OpenAI API key required. Add your key in the extension popup, or set OPENAI_API_KEY on the server.',
      });
      return;
    }

    const pipelineMode = mode === 'multi' || mode === 'single' ? mode : undefined;
    const result = await runEnhancementPipeline({
      rawPrompt: prompt.trim(),
      mode: pipelineMode,
      openaiApiKey,
      isFollowUp: typeof isFollowUp === 'boolean' ? isFollowUp : undefined,
    });

    res.json({
      originalPrompt: result.originalPrompt,
      finalPrompt: result.finalPrompt,
      analysis: result.analysis,
      llmCalls: result.llmCalls,
      mode: result.mode,
      kind: result.kind,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[API] /api/enhance failed:', message);
    res.status(500).json({ error: message });
  }
});

app.listen(port, async () => {
  console.log(`Server is running on http://localhost:${port}`);
  console.log(
    process.env.OPENAI_API_KEY
      ? 'Server OPENAI_API_KEY is set (optional fallback).'
      : 'No server OPENAI_API_KEY — users must provide their own key (BYOK).'
  );

  if (openai) {
    try {
      const models = await openai.models.list();
      console.log(`OpenAI API connected successfully! ${models.data.length} models available.`);
    } catch {
      console.error('Failed to connect to OpenAI API with server key.');
    }
  }
});

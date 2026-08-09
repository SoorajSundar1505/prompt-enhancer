#!/usr/bin/env node

/**
 * Cursor beforeSubmitPrompt hook — auto-enhances prompts before agent submission.
 * Requires Prompt Enhancer API: npm run dev (default http://localhost:3000)
 */

const API_URL = (process.env.PROMPT_ENHANCER_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  const raw = await readStdin();
  if (!raw.trim()) {
    console.log(JSON.stringify({ continue: true }));
    return;
  }

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    console.log(JSON.stringify({ continue: true }));
    return;
  }

  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  if (!prompt || prompt.length < 2) {
    console.log(JSON.stringify({ continue: true }));
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/enhance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    const data = (await response.json()) as { finalPrompt?: string };
    const finalPrompt = data.finalPrompt?.trim() || prompt;

    // Cursor may support updated_input in future builds; continue:true always sends.
    console.log(
      JSON.stringify({
        continue: true,
        updated_input: { prompt: finalPrompt },
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Enhancement failed';
    console.error(`[prompt-enhancer] ${message} — sending original prompt`);
    console.log(JSON.stringify({ continue: true }));
  }
}

main();

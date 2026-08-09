import { runEnhancementPipeline } from '../orchestrator/index.js';

async function main() {
  const prompt = process.argv.slice(2).join(' ').trim();

  if (!prompt) {
    console.error('Usage: npm run enhance -- "your prompt here"');
    process.exit(1);
  }

  const result = await runEnhancementPipeline({ rawPrompt: prompt });
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

# Prompt Enhancer

Turn short, vague prompts into clear, ready-to-send prompts — then auto-inject them into ChatGPT, Claude, Gemini, and other chat apps via a Chrome extension.

Works for **any topic** (travel, writing, learning, work, coding, everyday questions) — not only tech.

## How it works

```text
You type: "plan a weekend trip to Manali"
        ↓
API enhances the prompt (1 LLM call by default)
        ↓
Extension replaces the text and sends it
        ↓
ChatGPT / Claude / Gemini answers the improved prompt
```

## Stack

- TypeScript + Express API
- OpenAI (`gpt-4o-mini`) for enhancement
- Chrome extension (Manifest V3)

## Setup

### 1. API

```bash
cp .env.example .env
# Add your OPENAI_API_KEY to .env

npm install
npm run dev
```

Server runs at `http://localhost:3000`.

### 2. Chrome extension

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `extension/` folder
5. Open the extension popup and set:
   - **Enhancer API URL** — your Railway URL (e.g. `https://your-app.up.railway.app`)
   - **Your OpenAI API key** — from [platform.openai.com](https://platform.openai.com) (stored only in your browser)
   - **Enhancement mode** — Single or Multi
6. Open ChatGPT / Claude / Gemini, hard-refresh, and type normally

Each user pays for their own OpenAI usage (bring-your-own-key). The hosted API does not need your personal key for end users.

## API

### Enhance a prompt

```bash
curl -X POST http://localhost:3000/api/enhance \
  -H "Content-Type: application/json" \
  -d '{"prompt": "plan a weekend trip to Manali"}'
```

Response:

```json
{
  "originalPrompt": "plan a weekend trip to Manali",
  "finalPrompt": "...",
  "analysis": {
    "intent": "...",
    "missingInformation": [],
    "ambiguities": []
  },
  "llmCalls": 1,
  "mode": "single"
}
```

### Enhance and forward to a provider

```bash
curl -X POST http://localhost:3000/api/enhance-and-forward \
  -H "Content-Type: application/json" \
  -d '{"prompt": "build login page", "provider": "openai"}'
```

Supported `provider` values: `openai`, `anthropic`, `google`, `cursor`.

### Other endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/api/providers` | List providers |
| `POST` | `/api/enhance-and-chat` | Alias of enhance-and-forward |

### CLI

```bash
npm run enhance -- "explain black holes simply"
```

## Pipeline modes

| Mode | LLM calls | Notes |
|------|-----------|--------|
| `single` (default) | 1 | Analyze + enhance + polish in one call |
| `multi` | 3 | Analyzer → Enhancer → Reviewer |

Set in `.env`:

```env
PIPELINE_MODE=single
```

Or per request:

```json
{ "prompt": "...", "mode": "multi" }
```

## Environment

Copy from `.env.example`:

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | OpenAI key for enhancement |
| `PORT` | No | Default `3000` |
| `PIPELINE_MODE` | No | `single` or `multi` |
| `ANTHROPIC_API_KEY` | No | For Claude auto-forward |
| `GOOGLE_API_KEY` | No | For Gemini auto-forward |

Never commit `.env`. Use `.env.example` as the template.

## Extension support

- ChatGPT (`chatgpt.com`)
- Claude (`claude.ai`)
- Gemini (`gemini.google.com`)
- Perplexity, Poe, Copilot, Meta AI, Grok

## Project structure

```text
src/
  agents/          # Analyzer, enhancer, reviewer, unified single-pass
  orchestrator/    # Pipeline coordination
  services/        # Provider forwarding (OpenAI, Anthropic, Google, Cursor)
  cli/             # Local CLI
  index.ts         # Express API
extension/         # Chrome extension
privacy.html       # Privacy policy (Chrome Web Store)
```

## Privacy

- Prompt text is sent to your configured Prompt Enhancer API so it can be rewritten.
- Your **OpenAI API key** is stored in your browser and sent with each enhance request (BYOK). The server uses it for that request and is not meant to keep it permanently.
- Settings (API URL, mode) are stored in Chrome storage.

Full policy: [`privacy.html`](./privacy.html)

After GitHub Pages is enabled, the public URL will be:

```text
https://soorajsundar1505.github.io/prompt-enhancer/privacy.html
```

Use that URL in the Chrome Web Store **Privacy** tab.

## License

ISC

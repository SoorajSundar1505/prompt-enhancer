# Prompt Enhancer

Turn short, vague prompts into clear, ready-to-send prompts — then auto-inject them into ChatGPT, Claude, Gemini, and other chat apps via a Chrome extension.

Works for **any topic** (travel, writing, learning, work, coding, everyday questions) — not only tech.

## Demo

Watch a short walkthrough:

[demos/Prompt_Enhance_New.mp4](./demos/Prompt_Enhance_New.mp4)

## How it works

```text
You type a short prompt
        ↓
Extension sends it to the Prompt Enhancer API (with your OpenAI key)
        ↓
API returns an improved, answer-ready prompt
        ↓
Extension replaces the chat input and sends it
```

- **New prompts** → fuller enhancement  
- **Follow-ups** (e.g. “make it shorter”) → sent as written (no rewrite), so the chat stays clear  

## Stack

- TypeScript + Express API
- OpenAI (`gpt-4o-mini`) for enhancement
- Chrome extension (Manifest V3)
- Hosted API example: `https://prompt-enhancer-production-7cbc.up.railway.app`

## Setup

### 1. API (local)

```bash
cp .env.example .env
npm install
npm run dev
```

Server: `http://localhost:3000`  
Production start command: `npm start`

`OPENAI_API_KEY` in `.env` is **optional** if users bring their own key via the extension.

### 2. Chrome extension

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select `extension/`
4. Open the popup and set:
   - **Enhancer API URL** — defaults to the Railway URL (or use `http://localhost:3000` for local)
   - **Your OpenAI API key** — from [platform.openai.com](https://platform.openai.com) (stored only in your browser)
   - **Mode** — Single (1 call) or Multi (3 calls)
5. Open ChatGPT / Claude / Gemini, hard-refresh, type normally

Each user pays for their own OpenAI usage (**BYOK**).

## API

### Enhance a prompt

```bash
curl -X POST https://prompt-enhancer-production-7cbc.up.railway.app/api/enhance \
  -H "Content-Type: application/json" \
  -H "x-openai-api-key: sk-your-key" \
  -d '{"prompt": "plan a weekend trip to Manali", "mode": "single"}'
```

Response includes `finalPrompt`, `analysis`, `llmCalls`, `mode`, and `kind` (`new` | `followup`).

### Enhance and forward

```bash
curl -X POST http://localhost:3000/api/enhance-and-forward \
  -H "Content-Type: application/json" \
  -H "x-openai-api-key: sk-your-key" \
  -d '{"prompt": "build login page", "provider": "openai"}'
```

Providers: `openai`, `anthropic`, `google`, `cursor`.

### Other endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check (`byok`, `serverKeyConfigured`) |
| `GET` | `/api/providers` | List providers |
| `POST` | `/api/enhance-and-chat` | Alias of enhance-and-forward |

### CLI

```bash
npm run enhance -- "explain black holes simply"
```

(Uses server `OPENAI_API_KEY` from `.env`.)

## Pipeline modes

| Mode | LLM calls | Notes |
|------|-----------|--------|
| `single` (default) | 1 | One-shot enhance |
| `multi` | 3 | Analyzer → Enhancer → Reviewer (new prompts only; follow-ups are never rewritten) |

Set in `.env` with `PIPELINE_MODE=single`, in the extension popup, or per request with `"mode": "multi"`.

## Environment

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | No* | Optional server fallback; users normally send their own key |
| `PORT` | No | Default `3000` |
| `PIPELINE_MODE` | No | `single` or `multi` |
| `ANTHROPIC_API_KEY` | No | Claude auto-forward |
| `GOOGLE_API_KEY` | No | Gemini auto-forward |

\*Required for local CLI / server-only use without BYOK headers.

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
  orchestrator/    # Pipeline + follow-up detection
  services/        # Provider forwarding
  utils/           # Prompt kind helpers
  cli/             # Local CLI
  index.ts         # Express API
extension/         # Chrome extension
demos/             # Demo video
privacy.html       # Privacy policy (Chrome Web Store)
```

## Privacy

- Prompt text is sent to the configured API to be rewritten.
- Your **OpenAI API key** is stored in the browser and sent per request (BYOK). The server is not meant to keep it permanently.
- Settings (API URL, mode) are stored in Chrome storage.

Full policy: [`privacy.html`](./privacy.html)

Public URL (GitHub Pages):

```text
https://soorajsundar1505.github.io/prompt-enhancer/privacy.html
```

## License

ISC

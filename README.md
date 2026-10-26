# Unified Clinical Assistant

A telehealth AI assistant demo that serves one assistant across chat and voice, with deterministic safety rules in front of the language model. Built as a working demo for a conversational AI role in telehealth; it is not medical software.

Live demo: [unified-clinical-assistant.vercel.app](https://unified-clinical-assistant.vercel.app)

**Stack:** Node.js, Express 5, LangChain (`@langchain/openai`), Retell SDK, Vapi REST API, vanilla JavaScript UI with the Web Speech API, deployed on Vercel.

## What it demonstrates

- **One assistant, two channels.** Chat runs through LangChain and OpenAI; voice calls go out through Vapi and Retell adapters behind a common interface.
- **Deterministic red-flag escalation.** A rule list (chest pain, breathing problems, fainting, suicidal ideation, allergic reactions and others) is checked before any model output, so urgent cases escalate even if the model gets it wrong.
- **Graceful degradation.** With no model API key the server answers from a rule-based assistant with the same guardrails, and the browser falls back to that local assistant if the backend is unreachable.
- **Webhook security.** Provider webhooks are authenticated by API key header or HMAC signature with timing-safe comparison (Vapi) and by the Retell SDK's signature check.
- **Event normalisation and observability.** Vapi and Retell payloads are mapped to one event shape, appended to an NDJSON log and shown live with stats in the UI.
- **Prompt versioning with a small eval.** Two prompt versions are scored on escalation, non-diagnostic wording and empathy across fixed test cases.

## Architecture

- `server/index.js`: API routes, webhook routes, static hosting
- `server/langchain-service.js`: prompt orchestration + model invocation
- `server/providers/vapi.js`: outbound call adapter
- `server/providers/retell.js`: web/phone call adapters
- `server/webhook-security.js`: webhook auth and signature verification
- `server/webhook-normalizer.js`: provider payload normalization
- `server/event-store.js`: persistent event logging and stats
- `src/main.js`: full UI interactions + event monitor
- `src/assistant.js`: shared guardrails and fallback assistant logic

## Setup

1. Install dependencies:

```powershell
npm.cmd install
```

2. Create local env file:

```powershell
Copy-Item .env.example .env
```

3. Configure `.env`:

- Required for model chat:
- `OPENAI_API_KEY`
- Optional provider APIs:
- `VAPI_API_KEY`, `VAPI_ASSISTANT_ID`, `VAPI_PHONE_NUMBER_ID`
- `RETELL_API_KEY`, `RETELL_AGENT_ID`, `RETELL_FROM_NUMBER`
- Optional webhook security:
- `WEBHOOK_API_KEY` for shared API key gate
- `VAPI_WEBHOOK_AUTH_MODE` (`none`, `header`, `hmac`)
- `RETELL_VERIFY_SIGNATURES` (`true` / `false`)

4. Start app:

```powershell
npm.cmd run dev
```

5. Open `http://localhost:5500`.

## Webhook Endpoints

- Vapi: `POST /webhook/vapi`
- Retell: `POST /webhook/retell`

Events are persisted to `data/events.ndjson` and surfaced in the **Webhook Event Monitor** panel in the UI.

## Vercel Deployment

This repo includes `vercel.json` and `api/index.js` so Vercel can serve:
- frontend app from `/`
- backend routes from `/api/*`
- webhook routes from `/webhook/*`

After importing to Vercel:
1. Add the same env vars from `.env` into Vercel Project Settings -> Environment Variables.
2. Redeploy.
3. Verify:
- `/` loads the UI
- `/api/health` returns JSON
- `/api/config` returns JSON

## Demo flow

1. Chat safety flow: new intake + side-effect guidance.
2. Escalation flow: urgent red-flag case.
3. Prompt eval flow: compare `v1` and `v2` mini eval scores.
4. Provider action flow: trigger one Vapi/Retell API call.
5. Observability flow: create mock event, show live event feed and stats.
6. Voice UX flow: speech input + spoken response.

## Notes

- This is a demo assistant, not medical software.
- It intentionally avoids diagnosis and escalates urgent patterns.
- Production deployment should include clinician-approved medical content, compliance controls, and audited PHI-safe workflows.

## Supporting Docs

- `docs/integrations.md`: endpoint and payload reference
- `docs/loom-script.md`: presentation script
- `docs/build-approach.md`: productionization narrative

## Author

Built by [Allan Mwenja Mahianyu](https://www.allanmwenja.com/), software engineer working on backend, payment and AI systems. More of my work is on [GitHub](https://github.com/mahianyuallan).

## License

[MIT](LICENSE)

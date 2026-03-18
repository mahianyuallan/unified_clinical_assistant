# Unified Telehealth AI Demo (Finished Product)

This project is a full interview demo for a **Senior Conversational AI & Prompt Engineer** role in telehealth.

It demonstrates:
- Unified assistant experience across chat and voice
- Safety-first GLP-1 guidance with deterministic red-flag escalation
- LangChain-backed chat orchestration with fallback behavior
- Live provider adapters for Vapi and Retell
- Webhook ingestion, verification, and event observability
- Prompt versioning and a mini evaluation harness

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

## Loom Demo Flow (Recommended)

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

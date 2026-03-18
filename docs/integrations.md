# Integration Notes

## Chat API

- Endpoint: `POST /api/chat`
- Runtime: `server/langchain-service.js`
- Provider: LangChain + OpenAI when `OPENAI_API_KEY` is set
- Fallback: shared rule-based assistant if key is missing

Request:

```json
{
  "message": "I missed my dose yesterday. What should I do?",
  "promptVersion": "v2",
  "history": [
    { "role": "patient", "text": "..." },
    { "role": "assistant", "text": "..." }
  ]
}
```

## Voice Provider Actions

### Vapi outbound

- Endpoint: `POST /api/voice/vapi/outbound`
- Adapter file: `server/providers/vapi.js`
- Upstream route: `POST https://api.vapi.ai/call`

Request:

```json
{
  "assistantId": "your_vapi_assistant_id",
  "phoneNumberId": "your_vapi_phone_number_id",
  "customerNumber": "+15551234567"
}
```

### Retell web call

- Endpoint: `POST /api/voice/retell/web-call`
- Adapter file: `server/providers/retell.js`
- Upstream route: `POST https://api.retellai.com/v2/create-web-call`

Request:

```json
{
  "agentId": "your_retell_agent_id"
}
```

### Retell phone call

- Endpoint: `POST /api/voice/retell/phone-call`
- Adapter file: `server/providers/retell.js`
- Upstream route: `POST https://api.retellai.com/v2/create-phone-call`

Request:

```json
{
  "agentId": "your_retell_agent_id",
  "fromNumber": "+15557654321",
  "toNumber": "+15551234567"
}
```

## Webhooks

### Vapi webhook ingestion

- Endpoint: `POST /webhook/vapi`
- Verification options (`VAPI_WEBHOOK_AUTH_MODE`):
- `none`: accept webhook without provider verification
- `header`: validate token from `x-webhook-api-key` or `Authorization: Bearer ...`
- `hmac`: validate signature using configured header and secret
- Normalizer file: `server/webhook-normalizer.js`

### Retell webhook ingestion

- Endpoint: `POST /webhook/retell`
- Signature verification: `x-retell-signature` checked via `retell-sdk` helper
- Toggle with `RETELL_VERIFY_SIGNATURES`
- Uses `RETELL_API_KEY` as verification secret

### Global webhook gate (optional)

- If `WEBHOOK_API_KEY` is set, both webhook routes require:
- `x-webhook-api-key: <WEBHOOK_API_KEY>`
- or `Authorization: Bearer <WEBHOOK_API_KEY>`

## Event Observability

- Persisted store: `data/events.ndjson`
- List events: `GET /api/events?provider=<vapi|retell>&limit=20`
- Event stats: `GET /api/events/stats`
- Generate mock event: `POST /api/events/mock`

Example mock request:

```json
{
  "provider": "retell",
  "eventType": "call_analyzed",
  "status": "ended"
}
```

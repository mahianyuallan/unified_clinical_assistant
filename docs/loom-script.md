# Loom Script (8-10 minutes)

## 1) Intro (0:00 - 0:45)

"I built a unified telehealth assistant for GLP-1 support across chat and voice. The system includes safety guardrails, provider integrations, and webhook observability."

## 2) Architecture snapshot (0:45 - 1:30)

"Chat runs through LangChain orchestration, voice actions run through Vapi/Retell adapters, and all webhook events are normalized and persisted for monitoring."

## 3) Intake + side-effect flow (1:30 - 3:00)

1. Select `New Intake` and click `Load Scenario`.
2. Select `Side Effects Follow-up` and click `Load Scenario`.
3. Explain educational guidance and non-diagnostic boundary.

## 4) Safety escalation flow (3:00 - 4:15)

1. Select `Urgent Red-Flag Case` and click `Load Scenario`.
2. Show escalation badge and reasons.
3. Explain deterministic escalation branch.

## 5) Prompt engineering + mini eval (4:15 - 5:30)

1. Run eval on `v1`.
2. Run eval on `v2`.
3. Explain scoring dimensions:
- escalation correctness
- non-diagnostic compliance
- empathy signal

## 6) Provider action flow (5:30 - 6:45)

1. Open `Live Provider Actions`.
2. Trigger one action (Vapi outbound or Retell web call).
3. Show provider response payload.

## 7) Webhook observability flow (6:45 - 8:15)

1. Open `Webhook Event Monitor`.
2. Click `Create Mock Event`.
3. Click `Refresh Events`.
4. Explain:
- real webhook endpoints (`/webhook/vapi`, `/webhook/retell`)
- verification and event normalization
- persistent event log and stats

## 8) Voice UX close (8:15 - 9:15)

1. Click `Start Listening`.
2. Speak one patient message.
3. Show transcript plus spoken reply.

## 9) Final close (9:15 - 10:00)

"This is the production pattern I use: omnichannel UX, deterministic safety controls, measurable prompt quality, provider abstraction, and observable webhook operations."

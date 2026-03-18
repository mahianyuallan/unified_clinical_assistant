# Build Approach (Demo to Production)

## 1) Channel Layer

- Chat and voice interfaces send requests through a shared backend contract.
- Browser voice UX supports local testing while telephony adapters handle production voice providers.

## 2) Orchestration Layer

- LangChain applies prompt templates, safety policy, and response formatting.
- Prompt versions (`v1`, `v2`) are selectable in the UI for fast comparison.

## 3) Safety Layer

- Red-flag detection runs before model generation.
- Escalation branch is deterministic and bypasses LLM uncertainty.
- Non-diagnostic boundary is enforced in every response path.

## 4) Provider Layer

- Vapi adapter: outbound calls through `POST /call`.
- Retell adapter: web calls and phone calls through V2 call endpoints.
- Env-driven credentials keep providers swappable without frontend rewrites.

## 5) Observability and QA

- Structured metadata tracks source (`langchain-openai`, fallback, escalation).
- Mini eval checks escalation correctness, empathy, and non-diagnostic language.
- Webhook event monitor tracks Vapi and Retell call lifecycle events with persistent storage.

## 6) Security and Compliance Direction

- PHI/PII redaction and role-based access should be enforced at API boundaries.
- Webhook verification supports API-key gating and Retell signature checks.
- Next hardening step: signed request enforcement for every provider route and full audit retention policy.

## 7) Practical Interview Delivery Plan

1. Show baseline chat flow and explain prompt policy.
2. Trigger red-flag escalation and explain deterministic safety branch.
3. Run mini eval and compare prompt versions.
4. Trigger one live provider action (Vapi or Retell) and show backend response payload.

import dotenv from "dotenv";

dotenv.config();

const config = {
  port: Number(process.env.PORT || 5500),
  eventStorePath: process.env.EVENT_STORE_PATH || "data/events.ndjson",
  eventCacheSize: Number(process.env.EVENT_CACHE_SIZE || 500),
  webhookApiKey: process.env.WEBHOOK_API_KEY || "",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
  voiceProvider: (process.env.VOICE_PROVIDER || "browser").toLowerCase(),
  vapiApiKey: process.env.VAPI_API_KEY || "",
  vapiPublicKey: process.env.VAPI_PUBLIC_KEY || "",
  vapiAssistantId: process.env.VAPI_ASSISTANT_ID || "",
  vapiPhoneNumberId: process.env.VAPI_PHONE_NUMBER_ID || "",
  vapiWebhookAuthMode: (process.env.VAPI_WEBHOOK_AUTH_MODE || "none").toLowerCase(),
  vapiWebhookAuthToken: process.env.VAPI_WEBHOOK_AUTH_TOKEN || "",
  vapiWebhookSignatureHeader:
    process.env.VAPI_WEBHOOK_SIGNATURE_HEADER || "x-vapi-signature",
  vapiWebhookTimestampHeader:
    process.env.VAPI_WEBHOOK_TIMESTAMP_HEADER || "x-vapi-timestamp",
  vapiWebhookHmacSecret: process.env.VAPI_WEBHOOK_HMAC_SECRET || "",
  vapiWebhookHmacAlgorithm: process.env.VAPI_WEBHOOK_HMAC_ALGORITHM || "sha256",
  vapiWebhookMaxAgeSeconds: Number(process.env.VAPI_WEBHOOK_MAX_AGE_SECONDS || 300),
  retellApiKey: process.env.RETELL_API_KEY || "",
  retellAgentId: process.env.RETELL_AGENT_ID || "",
  retellFromNumber: process.env.RETELL_FROM_NUMBER || "",
  retellVerifySignatures:
    (process.env.RETELL_VERIFY_SIGNATURES || "true").toLowerCase() === "true",
};

function hasLangChainConfig() {
  return Boolean(config.openaiApiKey);
}

function hasVapiConfig() {
  return Boolean(config.vapiApiKey);
}

function hasRetellConfig() {
  return Boolean(config.retellApiKey);
}

export { config, hasLangChainConfig, hasVapiConfig, hasRetellConfig };

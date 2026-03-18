import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  config,
  hasLangChainConfig,
  hasRetellConfig,
  hasVapiConfig,
} from "./config.js";
import { generateChatReply } from "./langchain-service.js";
import { createVapiOutboundCall } from "./providers/vapi.js";
import {
  createRetellPhoneCall,
  createRetellWebCall,
} from "./providers/retell.js";
import { appendEvent, getEventStats, listEvents } from "./event-store.js";
import { extractRetellEvent, extractVapiEvent } from "./webhook-normalizer.js";
import {
  verifyApiKeyHeader,
  verifyRetellWebhook,
  verifyVapiWebhook,
} from "./webhook-security.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const staticDir = path.join(projectRoot, "src");

const app = express();
app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString("utf8");
    },
  }),
);
app.use(express.static(staticDir));

function getSourceIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (Array.isArray(fwd)) return fwd[0];
  if (typeof fwd === "string") return fwd.split(",")[0].trim();
  return req.ip || null;
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    now: new Date().toISOString(),
  });
});

app.get("/api/config", (_req, res) => {
  res.json({
    chat: {
      provider: hasLangChainConfig() ? "langchain-openai" : "rule-based-fallback",
      model: config.openaiModel,
    },
    voice: {
      selectedProvider: config.voiceProvider,
      vapiConfigured: hasVapiConfig(),
      retellConfigured: hasRetellConfig(),
      vapiPublicKey: config.vapiPublicKey || null,
      vapiAssistantId: config.vapiAssistantId || null,
      vapiPhoneNumberId: config.vapiPhoneNumberId || null,
      retellAgentId: config.retellAgentId || null,
    },
    webhook: {
      vapiEndpointPath: "/webhook/vapi",
      retellEndpointPath: "/webhook/retell",
      globalApiKeyEnabled: Boolean(config.webhookApiKey),
      vapiAuthMode: config.vapiWebhookAuthMode,
      retellSignatureVerification: config.retellVerifySignatures,
    },
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message = "", promptVersion = "v1", history = [] } = req.body || {};
    if (!String(message).trim()) {
      return res.status(400).json({
        error: "message is required",
      });
    }

    const output = await generateChatReply({
      message: String(message),
      promptVersion: String(promptVersion),
      history: Array.isArray(history) ? history : [],
    });

    res.json(output);
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "chat generation failed",
    });
  }
});

app.get("/api/events", (req, res) => {
  const provider = typeof req.query.provider === "string" ? req.query.provider : "";
  const limitRaw = Number(req.query.limit);
  const limit = Number.isFinite(limitRaw) ? limitRaw : 50;
  const events = listEvents({ provider, limit });
  res.json({
    ok: true,
    events,
  });
});

app.get("/api/events/stats", (_req, res) => {
  res.json({
    ok: true,
    stats: getEventStats(),
  });
});

app.post("/api/events/mock", (req, res) => {
  const provider = String(req.body?.provider || "vapi");
  const eventType = String(req.body?.eventType || "call_started");
  const callId = String(req.body?.callId || `mock-${Date.now()}`);
  const status = String(req.body?.status || "in_progress");

  const event = appendEvent({
    provider,
    eventType,
    callId,
    status,
    verified: true,
    notes: "Generated via /api/events/mock",
    payload: req.body?.payload || { sample: true },
    sourceIp: getSourceIp(req),
  });

  res.json({
    ok: true,
    event,
  });
});

app.post("/api/voice/vapi/outbound", async (req, res) => {
  if (!hasVapiConfig()) {
    return res.status(400).json({
      error: "Vapi is not configured. Set VAPI_API_KEY in .env.",
    });
  }
  try {
    const result = await createVapiOutboundCall(req.body || {});
    res.json({
      ok: true,
      provider: "vapi",
      result,
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "vapi call failed",
    });
  }
});

app.post("/api/voice/retell/web-call", async (req, res) => {
  if (!hasRetellConfig()) {
    return res.status(400).json({
      error: "Retell is not configured. Set RETELL_API_KEY in .env.",
    });
  }
  try {
    const result = await createRetellWebCall(req.body || {});
    res.json({
      ok: true,
      provider: "retell",
      result,
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "retell web call failed",
    });
  }
});

app.post("/api/voice/retell/phone-call", async (req, res) => {
  if (!hasRetellConfig()) {
    return res.status(400).json({
      error: "Retell is not configured. Set RETELL_API_KEY in .env.",
    });
  }
  try {
    const result = await createRetellPhoneCall(req.body || {});
    res.json({
      ok: true,
      provider: "retell",
      result,
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "retell phone call failed",
    });
  }
});

app.post("/webhook/vapi", (req, res) => {
  const rawBody = req.rawBody || JSON.stringify(req.body || {});
  const globalCheck = verifyApiKeyHeader(req);
  if (!globalCheck.verified) {
    appendEvent({
      ...extractVapiEvent(req.body || {}),
      verified: false,
      status: "rejected",
      notes: globalCheck.reason,
      sourceIp: getSourceIp(req),
    });
    return res.status(401).json({ error: globalCheck.reason });
  }

  const providerCheck = verifyVapiWebhook(req, rawBody);
  if (!providerCheck.verified) {
    appendEvent({
      ...extractVapiEvent(req.body || {}),
      verified: false,
      status: "rejected",
      notes: providerCheck.reason,
      sourceIp: getSourceIp(req),
    });
    return res.status(401).json({ error: providerCheck.reason });
  }

  const parsed = extractVapiEvent(req.body || {});
  const event = appendEvent({
    ...parsed,
    verified: true,
    notes: providerCheck.reason,
    sourceIp: getSourceIp(req),
  });

  res.json({
    ok: true,
    received: true,
    eventId: event.id,
  });
});

app.post("/webhook/retell", async (req, res) => {
  const rawBody = req.rawBody || JSON.stringify(req.body || {});
  const globalCheck = verifyApiKeyHeader(req);
  if (!globalCheck.verified) {
    appendEvent({
      ...extractRetellEvent(req.body || {}),
      verified: false,
      status: "rejected",
      notes: globalCheck.reason,
      sourceIp: getSourceIp(req),
    });
    return res.status(401).json({ error: globalCheck.reason });
  }

  const signatureCheck = await verifyRetellWebhook(req, rawBody);
  if (!signatureCheck.verified) {
    appendEvent({
      ...extractRetellEvent(req.body || {}),
      verified: false,
      status: "rejected",
      notes: signatureCheck.reason,
      sourceIp: getSourceIp(req),
    });
    return res.status(401).json({ error: signatureCheck.reason });
  }

  const parsed = extractRetellEvent(req.body || {});
  const event = appendEvent({
    ...parsed,
    verified: true,
    notes: signatureCheck.reason,
    sourceIp: getSourceIp(req),
  });

  res.json({
    ok: true,
    received: true,
    eventId: event.id,
  });
});

app.get("/", (_req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

app.listen(config.port, () => {
  console.log(
    `Telehealth AI demo server running at http://localhost:${config.port} (voice provider: ${config.voiceProvider})`,
  );
});

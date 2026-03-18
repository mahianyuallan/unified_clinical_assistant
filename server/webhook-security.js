import crypto from "node:crypto";
import { verify as verifyRetellSignature } from "retell-sdk/lib/webhook_auth";
import { config } from "./config.js";

function getHeader(req, name) {
  const key = String(name || "").toLowerCase();
  return req.headers[key];
}

function headerAsString(req, name) {
  const value = getHeader(req, name);
  if (Array.isArray(value)) return value[0] || "";
  return value ? String(value) : "";
}

function safeCompare(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function verifyApiKeyHeader(req, expectedToken = config.webhookApiKey) {
  const expected = expectedToken;
  if (!expected) return { verified: true, mode: "none", reason: "No API key configured" };

  const explicitKey = headerAsString(req, "x-webhook-api-key");
  const authorization = headerAsString(req, "authorization");
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  const provided = explicitKey || bearer;

  if (!provided) {
    return {
      verified: false,
      mode: "api-key",
      reason: "Missing webhook API key header",
    };
  }

  if (!safeCompare(provided, expected)) {
    return {
      verified: false,
      mode: "api-key",
      reason: "Invalid webhook API key",
    };
  }

  return { verified: true, mode: "api-key", reason: "Valid API key" };
}

function verifyVapiWebhook(req, rawBody) {
  const mode = config.vapiWebhookAuthMode;
  if (mode === "none") {
    return { verified: true, mode, reason: "Vapi webhook auth disabled" };
  }

  if (mode === "header") {
    return verifyApiKeyHeader(
      req,
      config.vapiWebhookAuthToken || config.webhookApiKey,
    );
  }

  if (mode === "hmac") {
    const signature = headerAsString(req, config.vapiWebhookSignatureHeader);
    const timestampRaw = headerAsString(req, config.vapiWebhookTimestampHeader);
    const secret = config.vapiWebhookHmacSecret;

    if (!secret) {
      return {
        verified: false,
        mode,
        reason: "Vapi HMAC mode enabled but no secret configured",
      };
    }

    if (!signature) {
      return {
        verified: false,
        mode,
        reason: `Missing signature header: ${config.vapiWebhookSignatureHeader}`,
      };
    }

    if (timestampRaw && config.vapiWebhookMaxAgeSeconds > 0) {
      const timestamp = Number(timestampRaw);
      if (Number.isFinite(timestamp)) {
        const ageSeconds = Math.abs(Date.now() / 1000 - timestamp);
        if (ageSeconds > config.vapiWebhookMaxAgeSeconds) {
          return {
            verified: false,
            mode,
            reason: `Webhook signature expired (${Math.round(ageSeconds)}s old)`,
          };
        }
      }
    }

    const bodyForSignature = timestampRaw ? `${timestampRaw}.${rawBody}` : rawBody;
    const digest = crypto
      .createHmac(config.vapiWebhookHmacAlgorithm, secret)
      .update(bodyForSignature)
      .digest("hex");

    const normalized = signature.includes("=")
      ? signature.split("=").pop()?.trim() || signature
      : signature.trim();
    if (!safeCompare(normalized, digest)) {
      return {
        verified: false,
        mode,
        reason: "Vapi webhook signature mismatch",
      };
    }

    return {
      verified: true,
      mode,
      reason: "Vapi webhook signature verified",
    };
  }

  return {
    verified: false,
    mode,
    reason: `Unsupported Vapi webhook auth mode: ${mode}`,
  };
}

async function verifyRetellWebhook(req, rawBody) {
  if (!config.retellVerifySignatures) {
    return {
      verified: true,
      mode: "disabled",
      reason: "Retell signature verification disabled",
    };
  }

  if (!config.retellApiKey) {
    return {
      verified: false,
      mode: "retell-signature",
      reason: "RETELL_API_KEY missing for signature verification",
    };
  }

  const signature = headerAsString(req, "x-retell-signature");
  if (!signature) {
    return {
      verified: false,
      mode: "retell-signature",
      reason: "Missing x-retell-signature header",
    };
  }

  try {
    const valid = await verifyRetellSignature(rawBody, config.retellApiKey, signature);
    return {
      verified: Boolean(valid),
      mode: "retell-signature",
      reason: valid ? "Retell signature verified" : "Retell signature mismatch",
    };
  } catch (error) {
    return {
      verified: false,
      mode: "retell-signature",
      reason:
        error instanceof Error
          ? `Retell verification error: ${error.message}`
          : "Retell verification error",
    };
  }
}

export { verifyApiKeyHeader, verifyRetellWebhook, verifyVapiWebhook };

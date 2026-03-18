import { config } from "../config.js";

const RETELL_BASE_URL = "https://api.retellai.com";

async function createRetellWebCall({ agentId }) {
  const payload = {
    agent_id: agentId || config.retellAgentId,
  };
  if (!payload.agent_id) {
    throw new Error("Retell web call requires agentId.");
  }

  const response = await fetch(`${RETELL_BASE_URL}/v2/create-web-call`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.retellApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `Retell web call creation failed (${response.status}): ${JSON.stringify(body)}`,
    );
  }

  return body;
}

async function createRetellPhoneCall({ toNumber, fromNumber, agentId }) {
  const payload = {
    from_number: fromNumber || config.retellFromNumber,
    to_number: toNumber,
    ...(agentId ? { agent_id: agentId } : {}),
  };

  if (!payload.from_number || !payload.to_number) {
    throw new Error("Retell phone call requires fromNumber and toNumber.");
  }

  const response = await fetch(`${RETELL_BASE_URL}/v2/create-phone-call`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.retellApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `Retell phone call creation failed (${response.status}): ${JSON.stringify(body)}`,
    );
  }

  return body;
}

export { createRetellWebCall, createRetellPhoneCall };

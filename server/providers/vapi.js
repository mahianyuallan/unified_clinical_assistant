import { config } from "../config.js";

const VAPI_BASE_URL = "https://api.vapi.ai";

async function createVapiOutboundCall({
  assistantId,
  phoneNumberId,
  customerNumber,
  customerName,
  metadata,
}) {
  const payload = {
    assistantId: assistantId || config.vapiAssistantId,
    phoneNumberId: phoneNumberId || config.vapiPhoneNumberId,
    customer: {
      number: customerNumber,
      name: customerName || "Telehealth Patient",
    },
    metadata: metadata || {},
  };

  if (!payload.assistantId || !payload.phoneNumberId || !payload.customer.number) {
    throw new Error(
      "Vapi call requires assistantId, phoneNumberId, and customerNumber.",
    );
  }

  const response = await fetch(`${VAPI_BASE_URL}/call`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.vapiApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `Vapi call creation failed (${response.status}): ${JSON.stringify(body)}`,
    );
  }
  return body;
}

export { createVapiOutboundCall };

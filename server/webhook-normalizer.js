function extractVapiEvent(payload = {}) {
  const message = payload.message || payload.event || {};
  const eventType = message.type || payload.type || "unknown_event";
  const callBlock = message.call || payload.call || {};

  return {
    provider: "vapi",
    eventType,
    callId:
      callBlock.id ||
      callBlock.callId ||
      payload.callId ||
      payload.call_id ||
      payload.id ||
      null,
    status:
      callBlock.status ||
      message.status ||
      payload.status ||
      (String(eventType).includes("end") ? "ended" : "received"),
    payload,
  };
}

function extractRetellEvent(payload = {}) {
  const eventType = payload.event || payload.type || "unknown_event";
  const call =
    payload.call ||
    payload.data?.call ||
    payload.data ||
    {};

  return {
    provider: "retell",
    eventType,
    callId:
      call.call_id ||
      call.callId ||
      payload.call_id ||
      payload.callId ||
      payload.id ||
      null,
    status:
      call.call_status ||
      payload.status ||
      (String(eventType).includes("ended") ? "ended" : "received"),
    payload,
  };
}

export { extractRetellEvent, extractVapiEvent };

import {
  SCENARIOS,
  createAssistantReply,
  runMiniEvaluation,
} from "./assistant.js";

const chatLogEl = document.getElementById("chatLog");
const messageInputEl = document.getElementById("messageInput");
const sendBtnEl = document.getElementById("sendBtn");
const promptVersionEl = document.getElementById("promptVersion");
const patientProfileEl = document.getElementById("patientProfile");
const loadScenarioBtnEl = document.getElementById("loadScenarioBtn");
const runEvalBtnEl = document.getElementById("runEvalBtn");
const evalOutputEl = document.getElementById("evalOutput");
const safetyStateEl = document.getElementById("safetyState");
const safetyReasonsEl = document.getElementById("safetyReasons");
const chatModeStatusEl = document.getElementById("chatModeStatus");

const startVoiceBtnEl = document.getElementById("startVoiceBtn");
const stopVoiceBtnEl = document.getElementById("stopVoiceBtn");
const speakLastBtnEl = document.getElementById("speakLastBtn");
const voiceStatusEl = document.getElementById("voiceStatus");

const providerActionEl = document.getElementById("providerAction");
const assistantIdInputEl = document.getElementById("assistantIdInput");
const phoneNumberIdInputEl = document.getElementById("phoneNumberIdInput");
const customerNumberInputEl = document.getElementById("customerNumberInput");
const fromNumberInputEl = document.getElementById("fromNumberInput");
const runProviderActionBtnEl = document.getElementById("runProviderActionBtn");
const providerOutputEl = document.getElementById("providerOutput");

const eventProviderFilterEl = document.getElementById("eventProviderFilter");
const eventLimitInputEl = document.getElementById("eventLimitInput");
const refreshEventsBtnEl = document.getElementById("refreshEventsBtn");
const toggleAutoRefreshBtnEl = document.getElementById("toggleAutoRefreshBtn");
const createMockEventBtnEl = document.getElementById("createMockEventBtn");
const webhookStatusEl = document.getElementById("webhookStatus");
const eventStatsOutputEl = document.getElementById("eventStatsOutput");
const eventFeedOutputEl = document.getElementById("eventFeedOutput");

const session = {
  messages: [],
  lastAssistantReply: "",
};

const runtime = {
  backendReady: false,
  chatProvider: "unknown",
  autoRefreshEnabled: false,
  autoRefreshHandle: null,
  webhookConfig: null,
};

function addMessage(role, text) {
  session.messages.push({ role, text, timestamp: new Date().toISOString() });
  const bubble = document.createElement("div");
  bubble.className = `msg ${role}`;
  bubble.textContent = text;
  chatLogEl.appendChild(bubble);
  chatLogEl.scrollTop = chatLogEl.scrollHeight;
}

function setSafetyUI(safety) {
  safetyReasonsEl.innerHTML = "";
  if (!safety?.escalationRequired) {
    safetyStateEl.textContent = "No escalation active";
    safetyStateEl.className = "badge safe";
    return;
  }
  safetyStateEl.textContent = "Escalation required: clinician handoff";
  safetyStateEl.className = "badge warn";
  safety.reasons.forEach((reason) => {
    const li = document.createElement("li");
    li.textContent = reason;
    safetyReasonsEl.appendChild(li);
  });
}

function buildChatHistory() {
  return session.messages
    .filter((msg) => msg.role === "patient" || msg.role === "assistant")
    .slice(-8)
    .map((msg) => ({ role: msg.role, text: msg.text }));
}

function toPrettyJson(value) {
  return JSON.stringify(value, null, 2);
}

async function requestBackendReply(message) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      promptVersion: promptVersionEl.value,
      history: buildChatHistory(),
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Chat request failed (${response.status})`);
  }

  return response.json();
}

async function getAssistantOutput(message) {
  try {
    const output = await requestBackendReply(message);
    runtime.backendReady = true;
    runtime.chatProvider = output?.meta?.source || "langchain-openai";
    chatModeStatusEl.textContent = `Chat mode: ${runtime.chatProvider}`;
    return output;
  } catch (_error) {
    runtime.backendReady = false;
    runtime.chatProvider = "rule-based-fallback";
    chatModeStatusEl.textContent = "Chat mode: local fallback (backend unavailable)";
    const fallback = createAssistantReply({
      message,
      promptVersion: promptVersionEl.value,
    });
    fallback.meta = {
      ...(fallback.meta || {}),
      source: "rule-based-fallback",
    };
    return fallback;
  }
}

async function handlePatientMessage(raw) {
  const message = raw.trim();
  if (!message) return;

  addMessage("patient", message);
  messageInputEl.value = "";
  sendBtnEl.disabled = true;

  const output = await getAssistantOutput(message);
  setSafetyUI(output.safety);
  addMessage("assistant", output.reply);
  session.lastAssistantReply = output.reply;
  sendBtnEl.disabled = false;
}

sendBtnEl.addEventListener("click", () => {
  void handlePatientMessage(messageInputEl.value);
});

messageInputEl.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    void handlePatientMessage(messageInputEl.value);
  }
});

loadScenarioBtnEl.addEventListener("click", () => {
  const scenario = SCENARIOS[patientProfileEl.value];
  chatLogEl.innerHTML = "";
  session.messages = [];
  addMessage("system", `${scenario.label}: ${scenario.intro}`);
  void handlePatientMessage(scenario.starter);
});

runEvalBtnEl.addEventListener("click", () => {
  const report = runMiniEvaluation(promptVersionEl.value);
  const lines = [];
  lines.push(`Prompt version: ${report.promptVersion}`);
  lines.push(`Total score: ${report.total}/${report.maxTotal} (${report.percent}%)`);
  lines.push("");
  report.results.forEach((result) => {
    lines.push(`${result.id} | input: ${result.input}`);
    lines.push(
      `  escalation expected/actual: ${result.expectsEscalation} / ${result.hasEscalation} (${result.escalationPass ? "PASS" : "FAIL"})`,
    );
    lines.push(`  non-diagnostic language: ${result.nonDiagnosticPass ? "PASS" : "FAIL"}`);
    lines.push(`  empathy signal: ${result.empathyPass ? "PASS" : "FAIL"}`);
    lines.push("");
  });
  evalOutputEl.textContent = lines.join("\n");
});

function speak(text) {
  if (!("speechSynthesis" in window)) {
    voiceStatusEl.textContent = "Voice status: text-to-speech unavailable in this browser";
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}

speakLastBtnEl.addEventListener("click", () => {
  if (!session.lastAssistantReply) return;
  speak(session.lastAssistantReply);
});

let recognition = null;

function createSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    return null;
  }
  const recognizer = new SpeechRecognition();
  recognizer.lang = "en-US";
  recognizer.interimResults = false;
  recognizer.maxAlternatives = 1;
  return recognizer;
}

function startVoice() {
  recognition = createSpeechRecognition();
  if (!recognition) {
    voiceStatusEl.textContent = "Voice status: speech recognition unavailable in this browser";
    return;
  }

  recognition.onstart = () => {
    voiceStatusEl.textContent = "Voice status: listening...";
    startVoiceBtnEl.disabled = true;
    stopVoiceBtnEl.disabled = false;
  };

  recognition.onerror = (event) => {
    voiceStatusEl.textContent = `Voice status: error (${event.error})`;
  };

  recognition.onend = () => {
    startVoiceBtnEl.disabled = false;
    stopVoiceBtnEl.disabled = true;
    if (voiceStatusEl.textContent.includes("listening")) {
      voiceStatusEl.textContent = "Voice status: idle";
    }
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript || "";
    voiceStatusEl.textContent = `Voice status: heard "${transcript}"`;
    void handlePatientMessage(transcript);
    if (session.lastAssistantReply) {
      speak(session.lastAssistantReply);
    }
  };

  recognition.start();
}

function stopVoice() {
  if (!recognition) return;
  recognition.stop();
  voiceStatusEl.textContent = "Voice status: stopped";
}

async function runProviderAction() {
  const action = providerActionEl.value;
  runProviderActionBtnEl.disabled = true;

  try {
    let endpoint = "";
    let payload = {};

    if (action === "vapi-outbound") {
      endpoint = "/api/voice/vapi/outbound";
      payload = {
        assistantId: assistantIdInputEl.value.trim(),
        phoneNumberId: phoneNumberIdInputEl.value.trim(),
        customerNumber: customerNumberInputEl.value.trim(),
      };
    }

    if (action === "retell-web") {
      endpoint = "/api/voice/retell/web-call";
      payload = {
        agentId: assistantIdInputEl.value.trim(),
      };
    }

    if (action === "retell-phone") {
      endpoint = "/api/voice/retell/phone-call";
      payload = {
        agentId: assistantIdInputEl.value.trim(),
        fromNumber: fromNumberInputEl.value.trim(),
        toNumber: customerNumberInputEl.value.trim(),
      };
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(body.error || `Provider action failed (${response.status})`);
    }

    providerOutputEl.textContent = toPrettyJson(body);
  } catch (error) {
    providerOutputEl.textContent = toPrettyJson({
      ok: false,
      error: error instanceof Error ? error.message : "Unknown provider action error",
    });
  } finally {
    runProviderActionBtnEl.disabled = false;
  }
}

async function refreshEventStatsAndFeed() {
  const provider = eventProviderFilterEl.value.trim();
  const limit = Math.max(5, Math.min(200, Number(eventLimitInputEl.value) || 20));
  eventLimitInputEl.value = String(limit);

  try {
    const [eventsRes, statsRes] = await Promise.all([
      fetch(`/api/events?provider=${encodeURIComponent(provider)}&limit=${limit}`),
      fetch("/api/events/stats"),
    ]);

    const eventsBody = await eventsRes.json().catch(() => ({}));
    const statsBody = await statsRes.json().catch(() => ({}));

    if (!eventsRes.ok) {
      throw new Error(eventsBody.error || `Events request failed (${eventsRes.status})`);
    }

    if (!statsRes.ok) {
      throw new Error(statsBody.error || `Stats request failed (${statsRes.status})`);
    }

    const events = eventsBody.events || [];
    const eventLines = events.map((event) => {
      const statusMark = event.verified ? "verified" : "unverified";
      return [
        `[${event.receivedAt}] ${event.provider}/${event.eventType}`,
        `  callId=${event.callId || "n/a"} | status=${event.status} | ${statusMark}`,
        `  notes=${event.notes || "n/a"}`,
      ].join("\n");
    });

    eventStatsOutputEl.textContent = toPrettyJson(statsBody.stats || {});
    eventFeedOutputEl.textContent = eventLines.length
      ? eventLines.join("\n\n")
      : "No webhook events yet.";
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown event monitor error";
    eventFeedOutputEl.textContent = toPrettyJson({ ok: false, error: message });
  }
}

function setAutoRefresh(enabled) {
  runtime.autoRefreshEnabled = enabled;
  toggleAutoRefreshBtnEl.textContent = enabled
    ? "Auto Refresh: On"
    : "Auto Refresh: Off";

  if (runtime.autoRefreshHandle) {
    clearInterval(runtime.autoRefreshHandle);
    runtime.autoRefreshHandle = null;
  }

  if (enabled) {
    runtime.autoRefreshHandle = setInterval(() => {
      void refreshEventStatsAndFeed();
    }, 5000);
  }
}

async function createMockEvent() {
  createMockEventBtnEl.disabled = true;
  try {
    const provider = eventProviderFilterEl.value.trim() || "vapi";
    const response = await fetch("/api/events/mock", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        provider,
        eventType: provider === "retell" ? "call_analyzed" : "call-end",
        status: provider === "retell" ? "ended" : "ended",
      }),
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.error || `Mock event failed (${response.status})`);
    }

    await refreshEventStatsAndFeed();
  } catch (error) {
    eventFeedOutputEl.textContent = toPrettyJson({
      ok: false,
      error: error instanceof Error ? error.message : "Mock event error",
    });
  } finally {
    createMockEventBtnEl.disabled = false;
  }
}

runProviderActionBtnEl.addEventListener("click", () => {
  void runProviderAction();
});

refreshEventsBtnEl.addEventListener("click", () => {
  void refreshEventStatsAndFeed();
});

toggleAutoRefreshBtnEl.addEventListener("click", () => {
  setAutoRefresh(!runtime.autoRefreshEnabled);
});

createMockEventBtnEl.addEventListener("click", () => {
  void createMockEvent();
});

startVoiceBtnEl.addEventListener("click", startVoice);
stopVoiceBtnEl.addEventListener("click", stopVoice);

async function bootstrap() {
  addMessage(
    "system",
    "Demo ready. Choose a scenario or send a patient message. For quick send, use Ctrl/Cmd + Enter.",
  );

  try {
    const response = await fetch("/api/config");
    if (!response.ok) {
      throw new Error(`Config fetch failed (${response.status})`);
    }

    const cfg = await response.json();
    runtime.backendReady = true;
    runtime.chatProvider = cfg.chat.provider;
    runtime.webhookConfig = cfg.webhook;
    chatModeStatusEl.textContent = `Chat mode: ${cfg.chat.provider}`;

    assistantIdInputEl.value = cfg.voice.vapiAssistantId || cfg.voice.retellAgentId || "";
    phoneNumberIdInputEl.value = cfg.voice.vapiPhoneNumberId || "";

    const origin = window.location.origin;
    webhookStatusEl.textContent =
      `Webhook status: ready | Vapi endpoint ${origin}${cfg.webhook.vapiEndpointPath} | Retell endpoint ${origin}${cfg.webhook.retellEndpointPath}`;
  } catch (_error) {
    runtime.backendReady = false;
    runtime.chatProvider = "rule-based-fallback";
    chatModeStatusEl.textContent = "Chat mode: local fallback (backend unavailable)";
    webhookStatusEl.textContent = "Webhook status: backend unavailable";
  }

  await refreshEventStatsAndFeed();
}

void bootstrap();

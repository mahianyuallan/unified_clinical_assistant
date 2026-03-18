import { ChatPromptTemplate } from "@langchain/core/prompts";
import { ChatOpenAI } from "@langchain/openai";
import {
  PROMPT_LIBRARY,
  buildEscalationReply,
  createAssistantReply,
  getGuardrailSignals,
} from "../src/assistant.js";
import { config, hasLangChainConfig } from "./config.js";

const MODEL_FALLBACK = "rule-based";
let cachedModel = null;

function getModel() {
  if (!hasLangChainConfig()) return null;
  if (!cachedModel) {
    cachedModel = new ChatOpenAI({
      apiKey: config.openaiApiKey,
      model: config.openaiModel,
      temperature: 0.2,
    });
  }
  return cachedModel;
}

function formatHistory(history) {
  return history
    .slice(-8)
    .map((item) => `${item.role}: ${item.text}`)
    .join("\n");
}

function extractText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part?.type === "text") return part.text || "";
        return "";
      })
      .join(" ")
      .trim();
  }
  return "";
}

async function generateChatReply({ message, promptVersion, history = [] }) {
  const selectedPrompt = PROMPT_LIBRARY[promptVersion] || PROMPT_LIBRARY.v1;
  const safety = getGuardrailSignals(message);

  if (safety.escalationRequired) {
    return {
      reply: buildEscalationReply(),
      safety,
      meta: {
        promptVersion: selectedPrompt.id,
        source: "safety-escalation",
      },
    };
  }

  const model = getModel();
  if (!model) {
    const fallback = createAssistantReply({ message, promptVersion });
    return {
      ...fallback,
      meta: {
        ...fallback.meta,
        promptVersion: selectedPrompt.id,
        source: MODEL_FALLBACK,
      },
    };
  }

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      `You are a telehealth GLP-1 assistant. Style: ${selectedPrompt.style}. Safety policy: ${selectedPrompt.safety}`,
    ],
    [
      "system",
      "You provide educational support only and never diagnose. Keep responses to 70-120 words and include a clear next step. If uncertain, advise clinician follow-up.",
    ],
    ["system", "Conversation history:\n{historyText}"],
    ["human", "Patient message: {message}"],
  ]);

  const chain = prompt.pipe(model);
  const response = await chain.invoke({
    historyText: formatHistory(history),
    message,
  });

  const text = extractText(response.content).trim();
  const reply =
    text ||
    "I can provide general guidance and help summarize your concern for your care team. If symptoms worsen, contact your clinician promptly.";

  return {
    reply: `${reply} This is educational guidance, not a diagnosis.`,
    safety,
    meta: {
      promptVersion: selectedPrompt.id,
      model: config.openaiModel,
      source: "langchain-openai",
    },
  };
}

export { generateChatReply };

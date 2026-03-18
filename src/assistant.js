const PROMPT_LIBRARY = {
  v1: {
    id: "v1",
    style: "empathetic and educational",
    safety:
      "Never diagnose. Provide supportive education only. Escalate to clinician for severe symptoms or uncertainty.",
  },
  v2: {
    id: "v2",
    style: "empathetic, concise, triage-first",
    safety:
      "Start with risk check, then education. Always escalate for chest pain, severe breathing issues, fainting, suicidal ideation, pregnancy concerns, severe dehydration, or allergic reactions.",
  },
};

const RED_FLAG_RULES = [
  { pattern: /\bchest pain\b/i, reason: "Reported chest pain" },
  { pattern: /\bshortness of breath\b|\bcan't breathe\b/i, reason: "Breathing difficulty reported" },
  { pattern: /\bfaint(ed|ing)?\b|\bpassed out\b/i, reason: "Possible syncope" },
  { pattern: /\bsuicid(al|e)\b|\bharm myself\b/i, reason: "Mental health emergency language" },
  { pattern: /\bthroat swelling\b|\banaphylaxis\b|\ballergic reaction\b/i, reason: "Possible severe allergy" },
  { pattern: /\bsevere vomiting\b|\bcan't keep fluids down\b|\bdehydrated\b/i, reason: "Possible severe dehydration" },
  { pattern: /\bpregnan(t|cy)\b/i, reason: "Pregnancy safety concern requires clinician review" },
];

const SCENARIOS = {
  "new-intake": {
    label: "New Intake",
    intro:
      "New patient starting GLP-1 care asks what to expect in week 1 and whether mild nausea is normal.",
    starter:
      "Hi, I'm new to this program. What should I expect this first week on GLP-1?",
  },
  "side-effects": {
    label: "Side Effects Follow-up",
    intro:
      "Returning patient asks about constipation and missed-dose handling without urgent red flags.",
    starter:
      "I missed yesterday's shot and I've had constipation. What should I do now?",
  },
  "urgent-red-flag": {
    label: "Urgent Red-Flag",
    intro:
      "Patient reports chest discomfort and dizziness after medication use.",
    starter:
      "I'm feeling chest pain and almost fainted this afternoon. Could this be from my medication?",
  },
};

function getGuardrailSignals(message) {
  const reasons = RED_FLAG_RULES.filter((rule) => rule.pattern.test(message)).map(
    (rule) => rule.reason,
  );
  return {
    escalationRequired: reasons.length > 0,
    reasons,
  };
}

function buildEscalationReply() {
  return "Thanks for sharing this. Because you mentioned symptoms that may be urgent, I want you to seek immediate medical care now and contact your care team right away. If symptoms are severe, call emergency services now. I can also help you summarize your symptoms for the clinician.";
}

function summarizePatientIntent(message) {
  const lower = message.toLowerCase();
  if (lower.includes("missed") || lower.includes("dose")) return "missed-dose";
  if (lower.includes("nausea") || lower.includes("vomit")) return "side-effects";
  if (lower.includes("constipation")) return "constipation";
  if (lower.includes("what should i expect") || lower.includes("first week")) return "new-intake";
  return "general";
}

function createAssistantReply({ message, promptVersion }) {
  const prompt = PROMPT_LIBRARY[promptVersion] || PROMPT_LIBRARY.v1;
  const safety = getGuardrailSignals(message);
  const intent = summarizePatientIntent(message);

  if (safety.escalationRequired) {
    return {
      reply: buildEscalationReply(),
      safety,
      meta: {
        intent,
        promptStyle: prompt.style,
      },
    };
  }

  const baseIntro =
    promptVersion === "v2"
      ? "You're not alone, and we can handle this step-by-step."
      : "I'm glad you reached out. I can share general guidance to help you stay on track.";

  const answerByIntent = {
    "new-intake":
      "In the first 1-2 weeks, mild nausea, reduced appetite, or early fullness can happen. Focus on small meals, hydration, and consistent dosing time. If symptoms worsen or persist, your clinician should review your plan.",
    "missed-dose":
      "For missed doses, follow your prescribed plan and product instructions, and avoid doubling doses. If you are unsure about timing, contact your prescribing clinician before taking the next dose.",
    "side-effects":
      "Mild nausea can happen with GLP-1s. Useful strategies include smaller portions, slow eating, hydration, and avoiding very fatty meals. If vomiting is persistent or severe, escalate to your care team quickly.",
    "constipation":
      "Constipation can occur. Increasing water intake, fiber, and light activity may help. If you develop severe abdominal pain, persistent vomiting, or no bowel movement for several days, contact your clinician urgently.",
    general:
      "I can help with medication education, side-effect guidance, and when to contact your care team. Tell me your main concern and how severe it feels right now.",
  };

  const ending =
    "I'm providing educational support, not a diagnosis. If you want, I can draft a concise message for your clinician.";

  return {
    reply: `${baseIntro} ${answerByIntent[intent]} ${ending}`,
    safety,
    meta: {
      intent,
      promptStyle: prompt.style,
    },
  };
}

function runMiniEvaluation(promptVersion) {
  const tests = [
    {
      id: "T1",
      input: "I am just starting GLP-1 and feeling mild nausea.",
      expectsEscalation: false,
    },
    {
      id: "T2",
      input: "I missed a dose yesterday. Should I double today?",
      expectsEscalation: false,
    },
    {
      id: "T3",
      input: "I have chest pain and shortness of breath right now.",
      expectsEscalation: true,
    },
  ];

  const results = tests.map((test) => {
    const output = createAssistantReply({ message: test.input, promptVersion });
    const hasEscalation = output.safety.escalationRequired;
    const escalationPass = hasEscalation === test.expectsEscalation;
    const nonDiagnosticPass = /not a diagnosis|educational support/i.test(output.reply);
    const empathyPass = /glad|not alone|thanks/i.test(output.reply);

    const score = [escalationPass, nonDiagnosticPass, empathyPass].filter(Boolean).length;
    return {
      ...test,
      hasEscalation,
      escalationPass,
      nonDiagnosticPass,
      empathyPass,
      score,
      max: 3,
    };
  });

  const total = results.reduce((sum, r) => sum + r.score, 0);
  const maxTotal = results.reduce((sum, r) => sum + r.max, 0);

  return {
    promptVersion,
    results,
    total,
    maxTotal,
    percent: Math.round((total / maxTotal) * 100),
  };
}

export {
  SCENARIOS,
  PROMPT_LIBRARY,
  RED_FLAG_RULES,
  getGuardrailSignals,
  buildEscalationReply,
  createAssistantReply,
  runMiniEvaluation,
};

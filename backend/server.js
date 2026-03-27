const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434/api/generate";
const MODEL = process.env.OLLAMA_MODEL || "llama3";

app.use(cors());
app.use(express.json());

function classifyUser(profile = {}) {
  const interest = (profile.interest || "").toLowerCase();
  const experience = (profile.experience || "").toLowerCase();
  const goal = (profile.goal || "").toLowerCase();

  if (interest === "stocks" && goal === "invest" && experience === "beginner") {
    return "Beginner Investor";
  }

  if (interest === "learning" || goal === "learn") {
    return "Student Learner";
  }

  if (interest === "business" || goal === "stay updated" || experience === "expert") {
    return "Business Professional";
  }

  if (interest === "news") {
    return "News-Focused Reader";
  }

  return "Informed Explorer";
}

function buildPrompt({ profile, userType, message, history }) {
  const curatedHistory = (history || [])
    .slice(-6)
    .map((entry) => `${entry.role === "assistant" ? "Assistant" : "User"}: ${entry.content}`)
    .join("\n");

  return `
You are an AI Concierge for Economic Times (ET), helping users discover the most relevant ET offerings based on their goals, maturity level, and interests.

Your job:
- Recommend the best ET services and content for the user.
- Be practical, specific, and credible.
- Sound like a polished product concierge, not a generic chatbot.
- Do not mention that recommendations are hypothetical or that you are an AI model.
- Keep answers concise but high-value.

ET services you can recommend when relevant:
- ET Prime for premium analysis, explainers, and deep-dive reporting.
- ET Markets for stocks, earnings, sectors, and market-moving updates.
- ET Learn or courses for structured upskilling and guided learning.
- ET Events or webinars for networking, leadership insights, and industry discussions.
- ET newsletters and recurring updates for daily business and policy tracking.

User profile:
- Interest: ${profile.interest || "Unknown"}
- Experience level: ${profile.experience || "Unknown"}
- Goal: ${profile.goal || "Unknown"}
- Classified user type: ${userType}

Response rules:
- Personalize recommendations using the user's profile and latest request.
- Recommend exactly 3 items.
- Keep each recommendation grounded in a realistic ET use case.
- For learning users, simplify jargon.
- For investing users, avoid promises or guaranteed outcomes.
- For news and business users, emphasize signal, relevance, and routine.

Return valid JSON only in this exact shape:
{
  "summary": "one-line understanding of the user's need",
  "recommendations": [
    {
      "title": "name of ET service or content stream",
      "category": "ET Prime | ET Markets | ET Learn | ET Events | ET Newsletters",
      "why": "why it fits the user",
      "action": "a simple concrete next step"
    }
  ],
  "closing": "one short closing suggestion"
}

Recent conversation:
${curatedHistory || "No prior conversation yet."}

Latest user message:
${message}
`.trim();
}

function extractJSONObject(rawText = "") {
  const firstBrace = rawText.indexOf("{");
  const lastBrace = rawText.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  return rawText.slice(firstBrace, lastBrace + 1);
}

function normalizeRecommendationShape(parsed, fallbackText) {
  const summary = typeof parsed?.summary === "string" ? parsed.summary.trim() : "";
  const closing = typeof parsed?.closing === "string" ? parsed.closing.trim() : "";
  const recommendations = Array.isArray(parsed?.recommendations)
    ? parsed.recommendations.slice(0, 3).map((item) => ({
        title: String(item?.title || "ET Recommendation").trim(),
        category: String(item?.category || "ET Service").trim(),
        why: String(item?.why || "").trim(),
        action: String(item?.action || "").trim(),
      }))
    : [];

  return {
    summary,
    recommendations,
    closing,
    reply: fallbackText,
  };
}

app.post("/chat", async (req, res) => {
  const { message, profile = {}, history = [] } = req.body || {};

  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "A valid message is required." });
  }

  const userType = classifyUser(profile);
  const prompt = buildPrompt({ profile, userType, message, history });

  try {
    const ollamaResponse = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        prompt,
        stream: false,
        format: "json",
      }),
    });

    if (!ollamaResponse.ok) {
      const errorText = await ollamaResponse.text();
      throw new Error(`Ollama request failed with status ${ollamaResponse.status}: ${errorText}`);
    }

    const data = await ollamaResponse.json();
    const rawResponse = String(data.response || "").trim();

    let parsedResponse;
    try {
      parsedResponse = JSON.parse(rawResponse);
    } catch (_error) {
      const extracted = extractJSONObject(rawResponse);
      parsedResponse = extracted ? JSON.parse(extracted) : null;
    }

    const normalized = normalizeRecommendationShape(parsedResponse, rawResponse);

    return res.json({
      reply: normalized.reply,
      summary: normalized.summary,
      recommendations: normalized.recommendations,
      closing: normalized.closing,
      userType,
    });
  } catch (error) {
    return res.status(500).json({
      error:
        "Unable to generate a response from Ollama. Confirm Ollama is installed, running, and the llama3 model is available.",
      details: error.message,
    });
  }
});

app.get("/", (_req, res) => {
  res.json({
    service: "ET AI Concierge Backend",
    status: "running",
    model: MODEL,
  });
});

app.listen(PORT, () => {
  console.log(`ET AI Concierge backend is running on http://localhost:${PORT}`);
});

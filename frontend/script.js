const API_URL = "http://localhost:3000/chat";
const STORAGE_KEY = "et-ai-concierge-state";

const defaultProfile = {
  interest: "",
  experience: "",
  goal: "",
  userType: "Discovering...",
};

const state = {
  onboardingStep: 0,
  profile: { ...defaultProfile },
  messages: [],
  isWaiting: false,
  hasBootstrapped: false,
};

const onboardingQuestions = [
  {
    key: "interest",
    question:
      "Welcome to ET AI Concierge. To tailor the right recommendations, what are you most interested in right now: Stocks, Learning, Business, or News?",
    options: ["Stocks", "Learning", "Business", "News"],
  },
  {
    key: "experience",
    question: "What best describes your experience level: Beginner, Intermediate, or Expert?",
    options: ["Beginner", "Intermediate", "Expert"],
  },
  {
    key: "goal",
    question: "What is your main goal today: Learn, Invest, or Stay updated?",
    options: ["Learn", "Invest", "Stay updated"],
  },
];

const chatWindow = document.getElementById("chatWindow");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const messageTemplate = document.getElementById("messageTemplate");
const samplePromptList = document.getElementById("samplePromptList");
const profileBadge = document.getElementById("profileBadge");
const onboardingBadge = document.getElementById("onboardingBadge");
const resetButton = document.getElementById("resetButton");

const profileElements = {
  interest: document.getElementById("interestValue"),
  experience: document.getElementById("experienceValue"),
  goal: document.getElementById("goalValue"),
  userType: document.getElementById("userTypeValue"),
};

function classifyUser(profile) {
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

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildPlainMessageHTML(text) {
  return escapeHTML(text).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
}

function buildRecommendationCards(recommendations = []) {
  return recommendations
    .map((item, index) => {
      const title = escapeHTML(item.title || `Recommendation ${index + 1}`);
      const category = escapeHTML(item.category || "ET Service");
      const why = escapeHTML(item.why || "");
      const action = escapeHTML(item.action || "");

      return `
        <article class="recommendation-card">
          <div class="recommendation-meta">
            <span class="recommendation-index">0${index + 1}</span>
            <span class="recommendation-category">${category}</span>
          </div>
          <h4>${title}</h4>
          <p>${why}</p>
          <div class="recommendation-action">
            <span>Next step</span>
            <p>${action}</p>
          </div>
        </article>
      `;
    })
    .join("");
}

function buildMessageHTML(payload) {
  const summary = payload.summary ? `<p class="message-intro">${escapeHTML(payload.summary)}</p>` : "";
  const cards = Array.isArray(payload.recommendations) && payload.recommendations.length
    ? `<div class="recommendation-grid">${buildRecommendationCards(payload.recommendations)}</div>`
    : "";
  const closing = payload.closing
    ? `<p class="message-closing">${escapeHTML(payload.closing)}</p>`
    : "";
  const fallbackText = !cards ? buildPlainMessageHTML(payload.rawText || "") : "";

  return `
    <div class="message-rich">
      ${summary || fallbackText}
      ${cards}
      ${closing}
    </div>
  `;
}

function saveState() {
  const persistedState = {
    onboardingStep: state.onboardingStep,
    profile: state.profile,
    messages: state.messages,
    hasBootstrapped: state.hasBootstrapped,
  };

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistedState));
}

function restoreState() {
  try {
    const rawState = window.localStorage.getItem(STORAGE_KEY);
    if (!rawState) {
      return false;
    }

    const persistedState = JSON.parse(rawState);

    state.onboardingStep = Number.isInteger(persistedState.onboardingStep)
      ? persistedState.onboardingStep
      : 0;
    state.profile = { ...defaultProfile, ...(persistedState.profile || {}) };
    state.messages = Array.isArray(persistedState.messages) ? persistedState.messages : [];
    state.hasBootstrapped = Boolean(persistedState.hasBootstrapped);

    return true;
  } catch (_error) {
    window.localStorage.removeItem(STORAGE_KEY);
    return false;
  }
}

function updateProfileCard() {
  profileElements.interest.textContent = state.profile.interest || "Not set";
  profileElements.experience.textContent = state.profile.experience || "Not set";
  profileElements.goal.textContent = state.profile.goal || "Not set";
  profileElements.userType.textContent = state.profile.userType;
  profileBadge.textContent = state.profile.userType;

  if (state.onboardingStep < onboardingQuestions.length) {
    onboardingBadge.textContent = `Onboarding ${state.onboardingStep + 1}/${onboardingQuestions.length}`;
  } else {
    onboardingBadge.textContent = "Profile ready";
  }
}

function scrollToBottom() {
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function addMessage(role, content, { isHTML = false, tempId = "", persist = true } = {}) {
  const fragment = messageTemplate.content.cloneNode(true);
  const row = fragment.querySelector(".message-row");
  const avatar = fragment.querySelector(".avatar");
  const bubble = fragment.querySelector(".message-bubble");

  row.classList.add(role);
  if (tempId) {
    row.dataset.tempId = tempId;
  }

  avatar.textContent = role === "bot" ? "ET" : "You";

  if (isHTML) {
    bubble.innerHTML = content;
  } else {
    bubble.textContent = content;
  }

  chatWindow.appendChild(fragment);
  scrollToBottom();

  if (persist && !tempId) {
    saveState();
  }
}

function renderSavedMessages() {
  chatWindow.innerHTML = "";

  state.messages.forEach((entry) => {
    if (entry.role === "assistant") {
      const html = entry.renderMode === "rich"
        ? buildMessageHTML(entry.payload || { rawText: entry.content || "" })
        : buildPlainMessageHTML(entry.content || "");
      addMessage("bot", html, { isHTML: true, persist: false });
      return;
    }

    addMessage("user", entry.content || "", { persist: false });
  });

  scrollToBottom();
}

function addTypingIndicator() {
  addMessage(
    "bot",
    '<div class="typing-bubble"><span></span><span></span><span></span></div>',
    { isHTML: true, tempId: "typing", persist: false }
  );
}

function removeTypingIndicator() {
  const typingNode = chatWindow.querySelector('[data-temp-id="typing"]');
  if (typingNode) {
    typingNode.remove();
  }
}

function queueBotText(message, persist = false) {
  window.setTimeout(() => {
    addMessage("bot", buildPlainMessageHTML(message), { isHTML: true, persist });
  }, 180);
}

function queueBotPayload(payload) {
  window.setTimeout(() => {
    addMessage("bot", buildMessageHTML(payload), { isHTML: true, persist: false });
  }, 180);
}

function askCurrentOnboardingQuestion() {
  const currentQuestion = onboardingQuestions[state.onboardingStep];
  if (!currentQuestion) {
    return;
  }

  const optionPrompt = `\n\nOptions: ${currentQuestion.options.join(" / ")}`;
  const questionText = currentQuestion.question + optionPrompt;
  state.messages.push({
    role: "assistant",
    content: questionText,
    renderMode: "plain",
  });
  queueBotText(questionText);
  saveState();
}

function normaliseOption(value, options) {
  const normalized = value.trim().toLowerCase();
  return options.find((option) => option.toLowerCase() === normalized) || "";
}

async function sendChatMessage(message) {
  state.isWaiting = true;
  sendButton.disabled = true;
  messageInput.disabled = true;
  addTypingIndicator();

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message,
        profile: state.profile,
        history: state.messages,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Unable to contact the ET concierge service.");
    }

    const data = await response.json();
    state.profile.userType = data.userType || state.profile.userType;
    updateProfileCard();

    const assistantEntry = {
      role: "assistant",
      content: data.reply || "",
      renderMode: "rich",
      payload: {
        summary: data.summary || "",
        recommendations: data.recommendations || [],
        closing: data.closing || "",
        rawText: data.reply || "",
      },
    };

    state.messages.push(assistantEntry);
    removeTypingIndicator();
    queueBotPayload(assistantEntry.payload);
    saveState();
  } catch (error) {
    removeTypingIndicator();

    const errorMessage =
      `I couldn’t reach the AI engine just now. Please make sure Ollama is running locally with \`ollama run llama3\`, then try again.\n\nTechnical detail: ${error.message}`;

    state.messages.push({
      role: "assistant",
      content: errorMessage,
      renderMode: "plain",
    });
    queueBotText(errorMessage);
    saveState();
  } finally {
    state.isWaiting = false;
    sendButton.disabled = false;
    messageInput.disabled = false;
    messageInput.focus();
  }
}

function handleOnboarding(message) {
  const currentQuestion = onboardingQuestions[state.onboardingStep];
  const selectedValue = normaliseOption(message, currentQuestion.options);

  if (!selectedValue) {
    const retryMessage =
      `Please choose one of these so I can profile you accurately: ${currentQuestion.options.join(", ")}.`;
    state.messages.push({
      role: "assistant",
      content: retryMessage,
      renderMode: "plain",
    });
    queueBotText(retryMessage);
    saveState();
    return;
  }

  state.profile[currentQuestion.key] = selectedValue;
  state.onboardingStep += 1;

  if (state.onboardingStep < onboardingQuestions.length) {
    updateProfileCard();
    saveState();
    askCurrentOnboardingQuestion();
    return;
  }

  state.profile.userType = classifyUser(state.profile);
  updateProfileCard();

  const completionMessage =
    `Perfect. I’ve profiled you as **${state.profile.userType}**.\n\nYou can now ask for ET recommendations, learning paths, market updates, or content suggestions tailored to your goals.`;

  state.messages.push({
    role: "assistant",
    content: completionMessage,
    renderMode: "plain",
  });
  queueBotText(completionMessage);
  saveState();
}

function handleSubmit(event) {
  event.preventDefault();

  const message = messageInput.value.trim();
  if (!message || state.isWaiting) {
    return;
  }

  addMessage("user", message, { persist: false });
  state.messages.push({ role: "user", content: message });
  messageInput.value = "";
  saveState();

  if (state.onboardingStep < onboardingQuestions.length) {
    handleOnboarding(message);
    return;
  }

  sendChatMessage(message);
}

function handleSamplePromptClick(event) {
  const button = event.target.closest(".sample-chip");
  if (!button) {
    return;
  }

  messageInput.value = button.textContent.trim();
  messageInput.focus();
}

function resetConversation() {
  state.onboardingStep = 0;
  state.profile = { ...defaultProfile };
  state.messages = [];
  state.hasBootstrapped = false;
  window.localStorage.removeItem(STORAGE_KEY);
  bootstrapConversation();
}

function bootstrapConversation() {
  chatWindow.innerHTML = "";

  if (restoreState() && state.messages.length) {
    renderSavedMessages();
    updateProfileCard();
    return;
  }

  state.onboardingStep = 0;
  state.profile = { ...defaultProfile };
  state.messages = [];
  state.hasBootstrapped = true;

  const introMessage =
    "Hello, I’m your ET AI Concierge. I’ll learn a little about your interests first, then I’ll recommend the most relevant ET services, content, and next steps.";

  addMessage("bot", buildPlainMessageHTML(introMessage), { isHTML: true, persist: false });
  state.messages.push({
    role: "assistant",
    content: introMessage,
    renderMode: "plain",
  });
  saveState();
  askCurrentOnboardingQuestion();
  updateProfileCard();
}

chatForm.addEventListener("submit", handleSubmit);
samplePromptList.addEventListener("click", handleSamplePromptClick);
resetButton.addEventListener("click", resetConversation);

bootstrapConversation();

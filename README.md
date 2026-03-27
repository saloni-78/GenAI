# ET AI Concierge

ET AI Concierge is a production-style hackathon project that helps users discover the most relevant Economic Times offerings based on their interests, experience level, and goals. The experience starts with a short onboarding flow, builds a user profile, and then uses a local Ollama model to generate personalized ET recommendations.

## Project Structure

```text
project/
  frontend/
    index.html
    style.css
    script.js
  backend/
    package.json
    server.js
  README.md
```

## Features

- Clean, premium chat interface built with HTML, CSS, and vanilla JavaScript
- Guided onboarding for interest, experience, and goal
- User profiling into audience types such as Beginner Investor and Business Professional
- Rich recommendation cards for ET services, each with fit and action steps
- Local browser persistence for profile state and chat continuity across refreshes
- Express backend with a `POST /chat` endpoint
- Real Ollama integration using `llama3`
- Loading indicator, auto-scroll, responsive design, and error handling
- Sample prompts for hackathon demos

## Setup Instructions

### 1. Install Node.js

Install Node.js 18 or newer:

- [https://nodejs.org/](https://nodejs.org/)

### 2. Install Ollama

Install Ollama from:

- [https://ollama.com/download](https://ollama.com/download)

### 3. Start the llama3 model

```bash
ollama run llama3
```

Keep Ollama running locally so the backend can call `http://localhost:11434/api/generate`.

### 4. Install backend dependencies

```bash
cd backend
npm install
```

### 5. Start the backend

```bash
cd backend
npm start
```

The Express server will run at:

```text
http://localhost:3000
```

### 6. Open the frontend

Open this file directly in your browser:

```text
frontend/index.html
```

You can also serve the frontend with any simple static server if you prefer.

## Demo Flow

1. Open the app UI.
2. Answer the onboarding questions:
   - Interest: Stocks / Learning / Business / News
   - Experience: Beginner / Intermediate / Expert
   - Goal: Learn / Invest / Stay updated
3. Ask follow-up questions like:
   - "I want to understand the stock market from scratch"
   - "Recommend the best ET services for a beginner investor"
   - "I need a business intelligence routine I can follow every morning"
   - "How can ET help me stay updated without feeling overwhelmed?"

## API

### `POST /chat`

Request body:

```json
{
  "message": "Recommend ET services for a beginner in stocks",
  "profile": {
    "interest": "Stocks",
    "experience": "Beginner",
    "goal": "Invest",
    "userType": "Beginner Investor"
  },
  "history": [
    {
      "role": "user",
      "content": "Recommend ET services for a beginner in stocks"
    }
  ]
}
```

Response:

```json
{
  "reply": "{\"summary\":\"...\",\"recommendations\":[...],\"closing\":\"...\"}",
  "summary": "You want a confident starting point for learning markets without overload.",
  "recommendations": [
    {
      "title": "ET Prime market explainers",
      "category": "ET Prime",
      "why": "Helps a beginner understand context behind market moves.",
      "action": "Start with one explainer each morning and save key concepts."
    }
  ],
  "closing": "If you want, I can turn this into a daily ET routine.",
  "userType": "Beginner Investor"
}
```

## Notes

- The frontend stores the onboarding profile in browser memory for the active session.
- The frontend now persists profile and chat history in `localStorage` for the current browser.
- Use the `New session` button in the UI to clear the saved state and restart onboarding.
- The backend recalculates the user type before prompting Ollama.
- The backend asks Ollama for JSON so the UI can render recommendation cards cleanly.
- If Ollama is not running, the UI shows a clear recovery message.

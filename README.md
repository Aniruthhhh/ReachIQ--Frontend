# ReachIQ
> **Every Opportunity Has Intelligence**

ReachIQ is a premium, AI-native Customer Engagement and CRM Platform built for modern D2C brands. It unifies customer data, builds intelligent segments via natural language, automates hyper-personalized marketing campaigns across channels (WhatsApp, Email, SMS), and monitors execution in real-time.

---

## 🏗 Architecture & Data Flow

ReachIQ is built as a modular monorepo using npm workspaces:

```
reachiq/
├── apps/
│   ├── web/          # Next.js 15 App (Landing Page + CRM Dashboard)
│   ├── api/          # Express + Prisma Backend (Local developer environment API)
│   └── channel/      # Decoupled Message Delivery Simulator
└── packages/
    └── db/           # Shared database models (Prisma)
```

### Deployed Cloud Architecture (Serverless + BaaS)
In production, the application runs entirely in a serverless, cloud-native manner:
1. **Next.js App**: Deployed on Vercel over HTTPS.
2. **Database Backend**: PostgreSQL database hosted securely on the InsForge platform.
3. **Catch-All API Routes**: Next.js Serverless Route Handlers at `app/api/[[...path]]/route.ts` execute all database operations, segmentation, campaign launches, and AI strategist queries natively in the cloud, resolving browser Mixed Content blocks.

---

## ✨ Features

1. **Cinematic Landing Page**: Futuristic intro animations, skip states, and a magnetic Opportunity Engine reactor core that directs users seamlessly to the CRM.
2. **AI-Powered Segment Builder**: Create dynamic cohorts using plain English (e.g., "spenders > 10,000 who haven't purchased in 60 days").
3. **5-Step Campaign Wizard**: Pick an audience, select a channel with AI recommendations, compose templates with custom tokens, schedule, and review AI-predicted CTR/conversion metrics.
4. **Live Delivery Funnel**: Watch campaigns send in real-time with an active event feed and live conversion graph.
5. **AI Strategist**: Chat with a Google Gemini copilot to get database-driven customer insights and auto-fill target segments.
6. **Detailed Reports**: Post-campaign intelligence reports highlighting what worked, what didn't, and subsequent target recommendations.

---

## 🛠 Tech Stack

- **Core**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Vanilla CSS with Tailwind CSS 3.4 for styling tokens
- **BaaS / Database**: PostgreSQL, PostgREST API (managed via InsForge SDK/REST)
- **AI Engine**: Google Gemini 1.5 Flash (with structured JSON formatting and rule-based fallback)
- **State & Routing**: React Query (TanStack Query v5), React Router (Vite navigation compatibility)
- **Animations**: Framer Motion & CSS custom keyframe animations

---

## 🚀 Installation & Local Development

### Prerequisites
- Node.js 18+ and npm
- (Optional) A Google Gemini API Key

### 1. Install Dependencies
Run from the root of the project:
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file at the root:
```bash
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Run Locally
To run the full dev environment (Next.js frontend, Express local API, and Channel simulator) concurrently:
```bash
npm run dev
```
- **Web App / CRM**: `http://localhost:3000`
- **Express API**: `http://localhost:3001`
- **Channel Simulator**: `http://localhost:3002`

---

## 🤖 AI-Native Development Workflow

ReachIQ incorporates advanced AI integrations:
- **Google Gemini 1.5 Flash** models are utilized serverless-side to parse natural language rules into PostgreSQL query filters.
- **Copywriting Copilot**: Suggests and generates messaging templates using customer data placeholders (`{name}`, `{city}`, `{total_spent}`).
- **Predictive CTR & ROI Engine**: Models conversion probabilities based on historical customer interaction histories.

---

## 🖼 Screenshots & User Journey

### 1. Introduction Video & Loading State
Futuristic visual load sequences introducing the platform's focus.

### 2. The Opportunity Engine Reactor
Click the central reactor core to charge energy levels and transition instantly to the CRM.

### 3. Unified CRM Dashboard
The main command center summarizing active campaigns, revenue opportunities, and customer cohorts.

*(All images and media are located under `/assets` and `/artifacts` folders).*

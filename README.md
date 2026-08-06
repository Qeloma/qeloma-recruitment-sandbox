# Qeloma Recruit - AI-Powered ATS Platform

![Qeloma Logo](./qeloma-logo-animated.svg)

**Qeloma Recruit** is a modern, AI-assisted Applicant Tracking System (ATS) built for high-velocity hiring teams. Generate job descriptions, conduct behavioral interviews, evaluate candidates with AI scoring, manage your talent pipeline, and automate communication—all in one platform.

## Features

### 🎯 Core Features

- **AI Job Description Generator** — Transform raw hiring notes into polished JDs with behavioral questions via Google Gemini
- **10-Point STAR Behavioral Interview Guide** — AI-crafted, skills-targeted interview frameworks for each role
- **Candidate Scorecard Evaluation** — Rate candidates on 10 behavioral competencies with AI-powered recommendations
- **Intelligent Candidate Matching** — AI analysis of candidate strengths, gaps, and role fit
- **Profile Verification Service** — Verify GitHub and LinkedIn profiles in real-time
- **ATS Pipeline Management** — Track candidates across 5 stages: Sourced → Screened → Interviewing → Offer Sent → Hired
- **Team Comments & Feedback** — Collaborative evaluation with team comments and ratings
- **Communication Automation** — Send templated emails: confirmations, reminders, feedback, offers
- **Analytics Dashboard** — Time-to-hire, source effectiveness, pipeline funnel analysis
- **PDF Export** — Generate job descriptions, interview guides, scorecards, and complete recruitment packages
- **AI Recruitment Chatbot** — Three modes: advisor (candidate evaluation), simulator (interview roleplay), refiner (JD optimization)
- **Employee Referral Program** — Track referral bonuses and hiring outcomes
- **Role Templates** — Pre-built templates for common positions with question banks

### 💻 Tech Stack

- **Frontend**: Angular 21, TypeScript 5 (strict), Tailwind CSS v4, Motion.js
- **Backend**: Express.js + Angular SSR
- **AI**: Google Gemini API (3.5-flash, 3.1-pro, 3.1-flash-lite)
- **Database**: Works with backend APIs for candidate storage
- **Export**: jsPDF for PDF generation
- **Charts**: D3.js for analytics visualizations

## Getting Started

### Prerequisites

- Node.js v16 or higher
- Google Gemini API key (get one free at [google.dev](https://google.dev))

### Installation

1. **Clone and install:**

   ```bash
   git clone https://github.com/yourusername/qeloma-recruit.git
   cd qeloma-recruit
   npm install
   ```

2. **Set up environment variables:**

   Create or update [.env.local](.env.local):

   ```bash
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

3. **Run locally:**

   ```bash
   npm run dev
   ```

   The app will start at [http://localhost:3000](http://localhost:3000)

4. **Build for production:**

   ```bash
   npm run build
   ```

### Available Scripts

| Command              | Description                                  |
|----------------------|----------------------------------------------|
| `npm run dev`        | Start dev server with hot reload (port 3000) |
| `npm run build`      | Build for production                         |
| `npm start`          | Serve production build                       |
| `npm run watch`      | Watch mode for development                   |
| `npm test`           | Run unit tests (Vitest)                      |
| `npm run lint`       | Run ESLint                                   |
| `npm run serve:ssr:app` | Serve SSR production build               |

## Deploy to Vercel

Qeloma Recruit is optimized for serverless deployment on Vercel.

### Option 1: Deploy with Git (Recommended)

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) and sign in
3. Click **"New Project"** and import your GitHub repository
4. Set environment variables:
   - Add `GEMINI_API_KEY` with your Google Gemini API key
5. Click **"Deploy"**

### Option 2: Deploy with Vercel CLI

1. Install Vercel CLI:

   ```bash
   npm i -g vercel
   ```

2. Deploy:

   ```bash
   vercel
   ```

3. Set `GEMINI_API_KEY` in Vercel dashboard:
   - Project Settings → Environment Variables
   - Redeploy after adding variables

### Environment Variables (Required for Production)

| Variable         | Description                              |
|------------------|------------------------------------------|
| `GEMINI_API_KEY` | Your Google Gemini API key (required)    |

### Deployment Tips

- Vercel auto-deploys on every push to main
- Preview deployments created for pull requests
- Check deployment logs in Vercel dashboard under "Deployments"
- SSR is pre-configured via `@angular/ssr`

---

**View Live:** Your app will be available at `https://your-project.vercel.app`

## Core Workflows

### Generate Job Description

1. Go to **Deliverables** tab
2. Paste raw hiring notes (role, requirements, team vibe, salary)
3. Click **"Generate with AI"**
4. AI generates polished JD + 10 behavioral questions
5. Export as PDF or copy to LinkedIn

### Evaluate Candidates

1. Go to **ATS** tab
2. Click candidate to open profile
3. Review GitHub/LinkedIn verification
4. Move candidate through pipeline stages
5. Add team comments and ratings
6. Go to **Scorecard** tab
7. Rate candidate on 10 STAR behavioral questions
8. Get AI recommendation (Strong Hire / Hold / Do Not Hire)

### Conduct Behavioral Interview

1. Use **Chatbot** → **Interview Simulator** mode
2. Ask candidate to answer interview questions
3. Get real-time feedback on STAR structure and evidence quality

### Manage Communication

1. Select candidate in ATS
2. Click **"Send Email"**
3. Choose template (confirm, reminder, feedback, offer)
4. Customize subject/body
5. Track in communication history

### Employee Referrals

1. Go to **Templates** tab → Employee Referral section
2. Add new referral (candidate name, role, referrer)
3. Track referral status and bonus payouts

## Project Structure

```
src/
├── app/
│   ├── app.ts                      # Main component (signals-based state)
│   ├── profile-verification.service.ts  # GitHub/LinkedIn verification
│   ├── analytics-charts.ts         # D3.js chart components
│   └── app.routes.ts               # Routing configuration
├── main.ts                          # Angular bootstrap
├── main.server.ts                   # SSR entry point
└── server.ts                        # Express server config
```

## Model Selection

Choose your Gemini model based on needs:

- **gemini-3.5-flash** (default) — Fast, cost-effective for JD generation
- **gemini-3.1-pro-preview** — Highest quality, supports extended thinking
- **gemini-3.1-flash-lite** — Lightweight, fastest responses

Enable **Extended Thinking** for deeper analysis on scorecard evaluations and complex JD customizations.

## Resilience & Fallbacks

Qeloma Recruit includes intelligent fallback systems:

- **AI Generation Fails?** → System adapts JD from notes dynamically
- **Profile Verification Unavailable?** → Falls back to client-side GitHub/LinkedIn validation
- **Scorecard AI Timeout?** → Calculates weighted score from manual ratings

This ensures your hiring workflow never breaks, even when external APIs are down.

## Accessibility & Design

- **WCAG 2.1 AA compliant** with semantic HTML, ARIA labels, keyboard navigation
- **4 theme options**: Frosted Slate, Frosted Ember, Paper Light, Signal Emerald
- **Responsive design** optimized for desktop and tablet
- **Motion-enabled** animations (can be disabled in OS settings)

## Data Privacy

All candidate data (names, emails, resumes, notes) is processed on-device or via secure API calls to Google Gemini. No data is stored permanently in this sandbox environment.

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit changes: `git commit -m "Add your feature"`
4. Push to branch: `git push origin feature/your-feature`
5. Open a Pull Request

## License

MIT License — See LICENSE file for details

## Support

For issues, feature requests, or questions:
- Open an issue on GitHub
- Check existing documentation

---

**Built with ❤️ by Qeloma for modern recruiting teams**

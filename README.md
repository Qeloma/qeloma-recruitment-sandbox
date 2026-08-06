# Qeloma AI Studio App

![Qeloma Logo](./qeloma-logo-animated.svg)

This contains everything you need to run and deploy your AI Studio app.

View your app in AI Studio: [https://ai.studio/apps/7763d687-81e8-4a9d-a6eb-47c6a58d13c4](https://ai.studio/apps/7763d687-81e8-4a9d-a6eb-47c6a58d13c4)

## Run Locally

**Prerequisites:** Node.js (v16 or higher)

1. Install dependencies:

   ```bash
   npm install
   ```

2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key:

   ```bash
   GEMINI_API_KEY=your_api_key_here
   ```

3. Run the app:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

## Deploy to Vercel

**Prerequisites:** Vercel account and [Vercel CLI](https://vercel.com/docs/cli)

### Option 1: Deploy with Vercel CLI

1. Install Vercel CLI (if not already installed):

   ```bash
   npm i -g vercel
   ```

2. Deploy your project:

   ```bash
   vercel
   ```

3. Follow the prompts and confirm the deployment settings
4. Set environment variables in Vercel dashboard:
   - Go to your project settings → Environment Variables
   - Add `GEMINI_API_KEY` with your Gemini API key
   - Redeploy for changes to take effect

### Option 2: Deploy with Git (Recommended)

1. Push your code to a GitHub repository
2. Go to [vercel.com](https://vercel.com) and sign in
3. Click "New Project" and import your GitHub repository
4. Configure environment variables:
   - Add `GEMINI_API_KEY` in the "Environment Variables" section
5. Click "Deploy"

### Environment Variables

Make sure the following environment variables are set in your Vercel project:

| Variable         | Description                |
|------------------|----------------------------|
| `GEMINI_API_KEY` | Your Google Gemini API key |

### Deployment Tips

- Vercel automatically deploys on every push to your main branch
- Preview deployments are created for pull requests
- Logs can be viewed in the Vercel dashboard under "Deployments"
- For production builds, Vercel optimizes automatically

---

**View Live:** Your deployed app will be available at `https://your-project.vercel.app`

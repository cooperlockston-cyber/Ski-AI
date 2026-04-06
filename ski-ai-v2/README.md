# Ski AI 🎿 — v2

AI-powered real-time crowd intelligence for Blue Mountain ski resort.

---

## ⚡ Deploy to Vercel

### Step 1 — Upload files
1. Go to [vercel.com/new](https://vercel.com/new)
2. Click **"Deploy without Git"** and drag this `ski-ai` folder in
3. Hit **Deploy** and wait ~30 seconds

### Step 2 — Add your Anthropic API key (REQUIRED)
This is why the error appears — the API key must be added as an environment variable:

1. In your Vercel project, go to **Settings** → **Environment Variables**
2. Click **Add New**
3. Name: `ANTHROPIC_API_KEY`
4. Value: your key from [console.anthropic.com](https://console.anthropic.com)
5. Select **All Environments** (Production + Preview + Development)
6. Click **Save**
7. Go to **Deployments** → click the **"..."** on your latest deployment → **Redeploy**

### Step 3 — Done!
Your site is now fully live with AI analysis working.

---

## Get an Anthropic API key
1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Sign up / log in
3. Go to **API Keys** → **Create Key**
4. Copy the key and paste it into Vercel as shown above

---

## File structure
```
ski-ai/
├── index.html          # Public skier page
├── dashboard.html      # Ops dashboard
├── api/
│   └── analyze.js      # Serverless proxy (keeps API key secret)
├── css/
│   └── main.css
├── js/
│   ├── data-store.js   # Shared state, calls /api/analyze
│   ├── dashboard.js    # Pipeline logic
│   └── public.js       # Public page
├── vercel.json
└── README.md
```

---

*Not affiliated with Blue Mountain Resort.*

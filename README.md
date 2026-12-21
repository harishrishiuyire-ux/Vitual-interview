# Virtual AI Teacher & Mock Interviewer

A spoken mock-interview app. You sign in with Google, upload your resume, turn on your camera, and **Aria**, an AI teacher, interviews you out loud. She reacts to each answer, gives a quick tip, and asks a follow-up question based on your resume. When you finish, you get a score and written feedback.

- **Frontend:** HTML + CSS + Vanilla JS (static, hosted on Netlify or Vercel)
- **Backend:** Node.js + Express (hosted on Render). It keeps the AI key secret and checks every Google sign-in.
- **Auth:** Google Identity Services, straight from Google Cloud (no Firebase)
- **AI:** Anthropic Claude *or* Google Gemini, picked with one environment variable
- **Voice:** the browser's Web Speech API (`SpeechRecognition` to listen, `SpeechSynthesis` to speak)

---

## 1. Folder structure

```
virtual-ai-teacher/
├── frontend/                 ← deploy this folder to Netlify / Vercel
│   ├── index.html
│   ├── style.css
│   ├── app.js                ← put GOOGLE_CLIENT_ID + Render URL at the top
│   └── vercel.json           ← headers for Vercel (camera/mic permission)
├── backend/                  ← deploy this folder to Render
│   ├── server.js
│   ├── package.json
│   └── .env.example          ← copy to .env for local dev
├── netlify.toml              ← tells Netlify to publish /frontend
├── render.yaml               ← optional one-click Render Blueprint
├── .gitignore                ← keeps .env and node_modules out of Git
└── README.md
```

### How it fits together

```
Browser (Netlify/Vercel)                         Render (Express)                  AI provider
─────────────────────────                        ─────────────────                 ───────────
Google button → ID token (JWT)  ── Bearer ──▶    verifies token with Google  ──▶  Claude / Gemini
Resume text + conversation      ──────────────▶  builds interviewer prompt   ◀──  reply text
Speaks reply aloud, listens     ◀──────────────  { reply }
```

The AI key lives only in Render's environment variables. The browser never sees it.

---

## 2. Run it locally (optional, but a good first test)

You need **Node.js 18.17 or newer**.

```bash
# Backend
cd backend
cp .env.example .env        # then fill in GOOGLE_CLIENT_ID and your AI key
npm install
npm start                   # → API listening on port 3000

# Frontend (new terminal, from the project root)
npx serve frontend -l 5500  # or: cd frontend && python3 -m http.server 5500
```

Open **http://localhost:5500** in Chrome or Edge.

> Don't open `index.html` by double-clicking it (`file://`). Google Sign-In and the camera only work over `http://localhost` or `https://`.

For local testing, `.env` should have `ALLOWED_ORIGINS=http://localhost:5500`.

---

## 3. Step A: Create the Google OAuth Client ID (GCP)

1. Go to **https://console.cloud.google.com** and sign in.
2. Use the project picker at the top to choose **New Project**. Name it (for example `virtual-ai-teacher`) and click **Create**, then select it.
3. Open the menu (☰), then **APIs & Services → OAuth consent screen**. In newer consoles this page is called **Google Auth Platform**. Click **Get started**.
   - **App name:** Virtual AI Teacher. **User support email:** your email.
   - **Audience:** External.
   - **Contact information:** your email. Agree to the policy and click **Create**.
4. **Audience** page: while the app is in **Testing**, only the emails you add under **Test users** can sign in. Add yourself. When you're ready for anyone to sign in, click **Publish app**. This app only asks for basic profile and email, so Google doesn't need to review it.
5. Go to **Clients** (or **APIs & Services → Credentials → + Create credentials → OAuth client ID**):
   - **Application type:** Web application
   - **Name:** Virtual AI Teacher Web
   - **Authorized JavaScript origins:** add each of these (no trailing slash, no paths):
     ```
     http://localhost
     http://localhost:5500
     https://YOUR-SITE.netlify.app        ← add after Step D (Netlify)
     https://YOUR-PROJECT.vercel.app      ← add after Step D (if you use Vercel)
     ```
   - **Authorized redirect URIs:** leave empty. The app signs in through a popup, so it doesn't need them.
   - Click **Create**.
6. Copy the **Client ID**. It looks like `1234567890-abc123.apps.googleusercontent.com`. You don't need the client secret.
7. Paste the Client ID in **two places**:
   - `frontend/app.js` → `GOOGLE_CLIENT_ID: '...'`
   - Backend env var `GOOGLE_CLIENT_ID` (in `.env` locally, and on Render later)

> Changes to origins can take from 5 minutes to a few hours to apply. If you see `Error 400: origin_mismatch` or "The given origin is not allowed", the exact URL in your browser's address bar is missing from **Authorized JavaScript origins**.

---

## 4. Step B: Push the code to GitHub

1. Go to **https://github.com/new**. Name the repo `virtual-ai-teacher`, choose Public or Private, and **don't** add a README (you already have one). Click **Create repository**.
2. In a terminal, from the project root:

```bash
git init
git add .
git commit -m "Virtual AI Teacher & Mock Interviewer"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/virtual-ai-teacher.git
git push -u origin main
```

3. Before pushing, run `git status` and check that **`backend/.env` is not listed**. `.gitignore` excludes it. Never commit API keys.

> The Google Client ID in `app.js` isn't a secret. It's meant to be public, so committing it is fine.

---

## 5. Step C: Deploy the backend on Render

1. Go to **https://render.com** and sign in with GitHub.
2. Click **+ New → Web Service** and pick your `virtual-ai-teacher` repo.
3. Fill in:
   | Setting | Value |
   |---|---|
   | Name | `virtual-ai-teacher-api` |
   | Language / Runtime | Node |
   | Branch | `main` |
   | **Root Directory** | `backend` |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | Free (or paid, so it doesn't sleep) |
4. Under **Environment Variables** (or the service's **Environment** tab later), add:
   | Key | Value |
   |---|---|
   | `GOOGLE_CLIENT_ID` | your Client ID from Step A |
   | `ALLOWED_ORIGINS` | `http://localhost:5500` for now. You'll add the Netlify/Vercel URL in Step E. |
   | `AI_PROVIDER` | `anthropic` or `gemini` |
   | `ANTHROPIC_API_KEY` | from https://console.anthropic.com → API Keys (if using Claude) |
   | `ANTHROPIC_MODEL` | `claude-sonnet-5-5` (or any model your key can use) |
   | `GEMINI_API_KEY` | from https://aistudio.google.com → Get API key (if using Gemini) |
   | `GEMINI_MODEL` | `gemini-3.5-flash-lite` (check Google's docs for current model names) |
   | `NODE_VERSION` | `20` |

   Don't set `PORT`. Render sets it for you.
5. Click **Create Web Service** and wait for the log to show `API listening on port …`.
6. **Your backend URL** is shown at the top of the service page, under the service name, for example:
   **`https://virtual-ai-teacher-api.onrender.com`**
   Open `https://…onrender.com/health` in a browser. You should see `{"ok":true,"provider":"anthropic"}`.

*Shortcut:* instead of steps 2–4, choose **+ New → Blueprint** and select the repo. Render reads `render.yaml` and only asks you for the secret values.

> **Free-plan note:** Render's free services go to sleep after about 15 minutes without traffic. The first request afterwards takes 30–60 seconds while it wakes up, and the app shows a "server may be waking up" message if that happens. A paid instance stays awake.

---

## 6. Step D: Deploy the frontend

**First**, open `frontend/app.js` and set your Render URL:

```js
API_BASE_URL: ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://localhost:3000'
  : 'https://virtual-ai-teacher-api.onrender.com',   // ← your Render URL, no trailing slash
```

Then commit and push:

```bash
git add frontend/app.js
git commit -m "Point frontend at Render backend"
git push
```

### Option 1: Netlify

1. Go to **https://app.netlify.com** and sign in with GitHub.
2. **Add new site → Import an existing project → GitHub** → pick `virtual-ai-teacher`.
3. The settings come from `netlify.toml` (publish directory `frontend`, no build). Leave them as they are and click **Deploy**.
4. **Your live URL** appears at the top of the site's **Site overview** page, for example `https://dazzling-unicorn-123abc.netlify.app`.
   To pick a nicer name, go to **Site configuration → Site details → Change site name** (for example `https://ai-interviewer-yourname.netlify.app`).

*No GitHub?* Go to **Add new site → Deploy manually** and drag the `frontend` folder onto the page.

### Option 2: Vercel

1. Go to **https://vercel.com** and sign in with GitHub.
2. **Add New… → Project** → import `virtual-ai-teacher`.
3. Set **Root Directory** to `frontend` (click *Edit* next to it). Framework Preset: **Other**. Leave Build Command empty.
4. Click **Deploy**.
5. **Your live URL** appears on the success screen and on the project dashboard under **Domains**, for example `https://virtual-ai-teacher.vercel.app`. The **Visit** button opens it.

---

## 7. Step E: Connect everything (don't skip this)

Once you have your frontend URL (say `https://ai-interviewer-yourname.netlify.app`):

1. **Render** → your service → **Environment** → edit `ALLOWED_ORIGINS`:
   ```
   http://localhost:5500,https://ai-interviewer-yourname.netlify.app
   ```
   Separate entries with commas and leave off trailing slashes. Save, and Render redeploys automatically.
2. **Google Cloud** → Clients → your Web client → **Authorized JavaScript origins** → add `https://ai-interviewer-yourname.netlify.app` → **Save**.
3. Wait a few minutes, open your live URL, click **Continue with Google**, upload a resume, and press **Start Interview**.

### Where your live URLs appear

| Service | Where to find it | Example |
|---|---|---|
| **Render** (backend) | Top of the Web Service page, under the service name | `https://virtual-ai-teacher-api.onrender.com` |
| **Netlify** (frontend) | Site overview page, top of the screen | `https://ai-interviewer-yourname.netlify.app` |
| **Vercel** (frontend) | Deployment success screen and Project → Domains | `https://virtual-ai-teacher.vercel.app` |

**The URL you share with people is the Netlify or Vercel one.** The Render URL is only the API.

---

## 8. Using the app

1. **Continue with Google.**
2. Upload your resume (PDF, DOCX or TXT). The text is extracted in your browser. Optionally type a target role.
3. **Start Interview.** Allow camera and microphone access.
4. Aria greets you and asks a question out loud. The glowing ring and waveform show she's **watching and listening**.
5. Answer out loud. When you pause for about 2 seconds, your answer is sent. You can also type in the box and press **Send**, which interrupts her if she's still talking.
6. **Mute**, **Camera off** and **End Interview** are in the control bar. Ending the interview gives you a score and feedback, and you can download the transcript.

**Browser support:** voice answers work in **Chrome and Edge** (desktop and Android). In Firefox and some Safari versions, Aria still speaks, but you'll type your answers. Wear headphones so her voice doesn't get picked up as your answer.

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| Google button says `origin_mismatch` / "origin not allowed" | Add the exact site URL to **Authorized JavaScript origins** in GCP, then wait a few minutes. |
| "Access blocked: app is in testing" | Add your email under **Audience → Test users**, or click **Publish app**. |
| "Cannot reach the server" | The Render free instance is waking up (wait about 60 seconds), or `API_BASE_URL` in `app.js` is wrong. |
| Browser console shows a CORS error | Add your frontend URL to `ALLOWED_ORIGINS` on Render (exact match, no trailing slash). |
| "Your Google session has expired" | Google ID tokens last about 1 hour. A sign-in popup appears and the interview carries on where it stopped. |
| "The AI teacher could not answer" | Check Render → **Logs**. Usually the API key is wrong, the account has no credit, or the model name is invalid. |
| PDF says "very little text was found" | It's a scanned image PDF. Upload a DOCX or TXT version instead. |
| Aria doesn't hear me | Use Chrome or Edge, allow the microphone, check you're not muted, and use HTTPS (or localhost). |
| Aria hears herself | Use headphones. The app doesn't listen while she speaks, but speakers can still echo. |

---

## 10. Security notes

- AI keys exist only on the server (`.env` locally, environment variables on Render).
- Every API call carries the user's Google ID token, which the backend verifies against your Client ID with `google-auth-library`.
- CORS only allows the origins you list. There is also a per-IP rate limit (150 requests per 15 minutes).
- Resumes are parsed in the browser and sent only to your backend and the AI provider. Nothing is stored on the server.

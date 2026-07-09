# Gmail AI Triage — Setup Guide

An Apps Script that scans your inbox every 10 minutes, labels emails with AI
(Gemini free tier — **$0/month**), and drafts replies for emails that need one.
It only **adds labels** and **creates drafts** — it never sends, archives, or
deletes anything.

## What you get

| Label | Meaning |
|---|---|
| ⚡ Action Required | Deadlines, requests, anything expecting you to act |
| 🎓 Uni | UoW announcements, courses, campus |
| 💼 Careers | Jobs, recruiters, applications |
| 🧾 Finance | Banking, bills, receipts |
| 📦 Orders | Shopping and delivery updates |
| 📰 Newsletters | Digests and marketing |
| 👤 Personal | Real humans writing to you |
| 🗑 Low Priority | Automated noise |
| ✍️ Draft Ready | A reply draft is waiting in the thread |

## Step 1 — Get a Gemini API key (free, no card)

1. Go to <https://aistudio.google.com/apikey>
2. Sign in with your Google account → **Create API key**
3. Copy the key (starts with `AIza...`)

> Free-tier note: Google may use free-tier prompts to improve its products.
> Only email metadata + the first 1,500 characters of each email are sent.

## Step 2 — Create the Apps Script project

**Option A — clasp (from this repo, recommended):**

```bash
npm i -g @google/clasp
clasp login                      # opens browser — sign in with your Gmail account
cd C:/Projects/gmail-ai
clasp create --type standalone --title "Gmail AI Triage" --rootDir ./src
clasp push
```

If `clasp push` complains about the Apps Script API, enable it first at
<https://script.google.com/home/usersettings> and retry.

**Option B — manual paste:**

1. Go to <https://script.google.com> → **New project**, name it "Gmail AI Triage"
2. Create one file per `src/*.gs` file and paste the contents
   (Config, Gemini, Triage, Budget, Backfill, Setup)
3. Project Settings → check **Show "appsscript.json"** → paste `src/appsscript.json`

## Step 3 — Add the API key

In the Apps Script editor: **Project Settings (gear icon) → Script Properties →
Add script property**

- Property: `GEMINI_API_KEY`
- Value: your key from Step 1

## Step 4 — Run setup()

1. In the editor, open `Setup.gs`, select the `setup` function, click **Run**
2. Google will ask you to authorize — approve (it's your own script accessing
   your own Gmail; the "unverified app" warning is normal for personal scripts —
   click *Advanced → Go to Gmail AI Triage*)
3. Check the execution log: you should see ✅ for both models, labels, and the trigger

## Step 5 — Preview the backlog (optional)

Run `estimateBackfill()` — it logs how many of the last 31 days' emails are
queued and confirms the cost ($0.00). The 10-minute trigger drains them
automatically; run `runBackfillBatch()` repeatedly if you want it done sooner.

## Day-to-day

- New email gets labeled within ~10 minutes of arriving
- Emails needing a reply get a draft **inside the thread** plus the ✍️ Draft
  Ready label — review, edit, and send yourself
- `showBudget()` logs today's API usage vs the daily cap
- `pause()` stops everything; `setup()` resumes

## Tuning

Everything lives in `src/Config.gs`: label names, models, the confidence
threshold for escalation, threads per run, and the daily call cap.

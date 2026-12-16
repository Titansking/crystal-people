# Crystal People (Lite): Technical Document & User Guide

**Live:** https://crystal-people-nu.vercel.app · **Code:** https://github.com/Titansking/crystal-people

## What it does
Crystal People is an internal tool for monthly performance check-ins for a 20-person team. A **manager** scores each employee 1–5 on Output Quality, Attendance and Teamwork and writes a comment. An **employee** sees their score history, a trend chart and the manager's feedback as a timeline. AI helps the manager write better reviews and helps the employee understand what to work on next.

## Architecture
```
Browser (React 19 client components)
   │  fetch JSON
   ▼
Next.js 16 on Vercel: server components + route handlers (Node runtime)
   ├─ /api/session      sign in / out (HMAC-signed httpOnly cookie)
   ├─ /api/reviews      manager-only upsert of a monthly review
   ├─ /api/ai/draft     notes → review comment
   ├─ /api/ai/check     pre-submit quality and fairness check (rule-based fallback)
   └─ /api/ai/summary   employee growth summary (cached)
   │                         │
   ▼                         ▼
Supabase Postgres        Groq API (free tier, openai/gpt-oss-120b,
(service-role, server)    OpenAI-compatible; Gemini works by changing an env var)
```

## Data model (Supabase)
- **`reviews`**: one row per monthly review: `employee_id`, `manager_id`, `review_month` (first day of the month), `output_quality`, `attendance`, `teamwork`, `comment`, `created_at`, `updated_at`, plus a generated `overall_score`.
  - `unique (employee_id, review_month)` enforces one review per month. Re-submitting the same month updates that row.
  - `check` constraints keep scores within 1–5 and the month on its first day. There is an index on `(employee_id, review_month desc)`.
- **`ai_summaries`**: a cached AI summary for each employee, keyed by a SHA-256 hash of that employee's review IDs and `updated_at` values. It regenerates only when reviews change.

## Auth and security
- **Login:** users are hardcoded (1 manager, 20 employees), as the brief allows. Choosing a user sets an **HMAC-signed, httpOnly** cookie, so editing the cookie to impersonate someone else is rejected.
- **Roles are enforced on the server in every route.** Employees get 403 when they try to submit a review, and they can only fetch their *own* reviews and summary, whatever ID they send.
- **RLS is on with no public policies**, so the public anon key can read nothing. All database access runs server-side with the service-role key, and the AI key never reaches the browser.
- **Validation:** zod validates every request on the server. Future months are rejected.

## AI design
| Feature | Grounding | Guardrails |
|---|---|---|
| **Draft from notes**: manager's shorthand → a 70–140 word comment in the manager's voice | Notes, this month's scores, and the last 3 reviews | Must use only facts from the input and must match the scores. Returns `missing_evidence` for dimensions with no example. The manager can undo or edit, and it is never auto-sent. |
| **Pre-submit check**: runs automatically on Submit | Scores, comment, last review, and swings of 2+ points **computed in code** | 5 issue types: score/comment mismatch, vague, not actionable, unfair or personal language, unexplained change. It is advisory: the manager can "Submit anyway". If the AI is down, rule-based checks run instead. |
| **Growth summary**: improving / watch / recurring feedback / one focus area with a concrete action | All reviews, plus per-dimension averages and changes **computed in code** | The model narrates numbers it was given rather than calculating them. Results are cached, and the UI labels the scores and comments as the source of truth. |

All AI calls go through a single `chatJSON()` helper. It uses JSON mode, validates the output with a zod schema, retries once on malformed output, has a 25-second timeout, maps 429 errors to a friendly "try again" message, and uses low reasoning effort for fast replies of about 2 seconds.

## Testing done
- Typecheck, lint and production build all pass cleanly.
- API tests: unauthenticated requests are rejected, an employee submitting gets 403, a tampered cookie is rejected, an out-of-range score gives 400, a future month gives 400.
- End-to-end browser runs (Playwright, desktop and mobile) locally and on production: manager scores → AI draft → AI check → save, and employee timeline + AI summary.
- An AI evaluation on a deliberately bad review ("Great job… a bit too emotional, typical", Quality 2 / Teamwork 1) flagged all 5 problem types. A specific, fair review passed with no issues.

## Running locally
`npm i` → copy `.env.example` to `.env.local` → run `supabase/schema.sql` in the Supabase SQL editor → `npm run seed` → `npm run dev`.

---

# User Guide

**Open:** https://crystal-people-nu.vercel.app. No password is needed (prototype sign-in).

## Signing in
- **Manager:** click **Ananya Mehta (Operations Manager)** at the top.
- **Employee:** click any of the 20 employee cards, or search by name, role or team.
- Use **Sign out** (top right) to switch users.

## Manager: reviewing the team
1. **Pick the month** with *Review month* at the top right. It defaults to the current month, and earlier months can be filled in too.
2. The **summary cards** show how many people are reviewed, the team average, the weakest dimension and how many people need support (overall ≤ 2.5).
3. In the **team list** on the left, use *Pending* to see who still needs a review. Click a person to open their review form.
4. **Score** Output Quality, Attendance and Teamwork from 1 to 5. Hover a number to see its meaning. *Last: n* shows last month's score.
5. **Write the comment** directly, or use AI:
   - Type rough notes under **Quick notes** (e.g. *"late 3x first week, closed audit early, helped new hire"*) and click **Draft comment**.
   - The draft appears in the comment box. Edit it freely or click **Undo**. A yellow hint lists any dimension your notes gave no example for.
6. Click **Submit review**. The **AI check** runs first:
   - If the review is fair and specific, it saves right away.
   - If not, it lists the problems (score doesn't match comment, too vague, no clear next step, personal language, or a big score change that isn't explained) with suggestions. Edit and submit again, or click **Submit anyway**.
   - You can also run **Check with AI** at any time without submitting.
7. Submitting the same person and month again **updates** that review (one review per person per month). Use **Next pending →** to move on.
8. Below the form, **Growth summary → Generate** prepares an AI brief for a 1:1, followed by the person's trend chart and past reviews.

## Employee: viewing your progress
- The **top cards** show your latest overall and per-dimension scores, with the change since last month.
- **Growth summary (AI)** shows what's improving, what to watch, recurring feedback from your manager and **one focus area** with a concrete action for next month. It updates automatically when a new review arrives.
- **Score trend** charts all three dimensions month by month.
- The **review timeline** lists every month (newest first) with scores, your manager's full comment, the reviewer's name and the date.

## Notes
- AI features need the Groq API. If it is unavailable, drafting and summaries show a retry message, and the pre-submit check falls back to basic rule-based checks, so reviews can always be submitted.
- Demo data covers July–December 2026, and 14 employees are pending for December.

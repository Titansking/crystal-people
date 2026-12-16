# Crystal People (Lite)

**Live demo:** https://crystal-people-nu.vercel.app · [Technical document](docs/TECHNICAL.md) · [AI note](docs/AI_NOTE.md)

Monthly performance check-ins for a 20-person team at Crystal Group.
Managers score each employee 1–5 on **Output Quality**, **Attendance** and **Teamwork** and write a comment. Employees see their score history and feedback as a timeline.

**Stack:** Next.js 16 (React 19, App Router) · Supabase (Postgres) · Groq free API (OpenAI gpt-oss-120b), with Gemini as a drop-in alternative · Tailwind · Recharts · deployed on Vercel.

## Where AI is used

AI is used where managers actually struggle: **writing good feedback**. Each feature is grounded in data the app already has.

| Feature | Who | What it does |
|---|---|---|
| **Draft from notes** | Manager | Turns rough notes ("late 3x, closed audit early, helped new hire") plus the scores and past reviews into a specific, respectful comment. It never invents facts, and it lists the dimensions where the notes had no evidence. |
| **Pre-submit review check** | Manager | Runs automatically on submit. It flags comments that contradict the score, vague comments, low scores with no clear next step, unfair or personal language, and 2+ point swings that aren't explained. The manager can edit or submit anyway. If the AI is down, rule-based checks run instead, so it never blocks the manager. |
| **Growth summary** | Employee (and manager before a 1:1) | Reads the whole review history and returns what's improving, what to watch, recurring feedback and **one** focus area with a concrete action. The trend numbers are computed in code, and the model only explains them. Results are cached in Supabase until the reviews change. |

## Run locally

```bash
npm install
cp .env.example .env.local      # fill in the keys
# In Supabase → SQL Editor, run supabase/schema.sql
npm run seed                    # 5 months of demo reviews (add -- --reset to wipe first)
npm run dev
```

Environment variables:

| Name | Purpose |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-only database access |
| `AI_API_KEY` | Groq API key (free) |
| `AI_BASE_URL`, `AI_MODEL` | Optional: point to any OpenAI-compatible API, such as Gemini |
| `SESSION_SECRET` | Signs the login cookie |

## Design notes

- **Login:** hardcoded users (1 manager, 20 employees). Picking a user sets an HMAC-signed, httpOnly cookie. Every API route checks the role on the server.
- **Data:** the `reviews` table has one row per employee per month, enforced by `unique (employee_id, review_month)`. Re-submitting a month updates that row. Check constraints keep scores within 1–5.
- **Security:** RLS is enabled with no public policies, so the anon key can read nothing. All queries run server-side with the service-role key, and access rules live in the API: managers see everyone, employees see only their own reviews. The AI key never reaches the browser.
- **AI reliability:** JSON-mode output is validated with zod, with one retry on malformed output, a 25 s timeout and clear errors. The checker falls back to rules when the AI is unavailable.

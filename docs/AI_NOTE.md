# Short note: why I used AI this way, and what I'd improve

**Why this use of AI.** In a monthly check-in tool, the scores are easy to enter. The weak part is the **written feedback**. Managers reviewing 20 people write rushed, generic comments ("good job, keep it up"). Sometimes the comment contradicts the score, and sometimes it drifts into personal remarks. Employees end up with numbers but no idea what to change. So I pointed AI at the quality of feedback, not at decoration:

1. **Draft from notes.** This removes the blank-page cost. The manager types what actually happened, and AI turns it into a clear, specific comment that matches the scores. The model is limited to the manager's facts, and it reports which dimensions still lack an example, so it pushes for evidence instead of making it up.
2. **Pre-submit check.** This is the feature I think adds the most value. Before a review reaches an employee, it flags scores that don't match the comment, vague wording, low scores with no next step, personal or biased language, and big score changes that aren't explained. It's a second pair of eyes on fairness, which is the riskiest part of performance reviews. It only advises: the manager stays in control and can submit anyway, and it falls back to rule-based checks if the AI is down.
3. **Growth summary.** This turns months of comments into "what's improving, what to watch, and the one thing to focus on next month", for the employee and for the manager before a 1:1.

A key design choice: **numbers are computed in code, and the model only explains them.** Score changes, averages and big swings are calculated deterministically and passed to the model as facts, so the AI can't make up a trend.

**What I'd improve with more time**
- **Real auth and multiple managers:** Supabase Auth with RLS policies per role, so the database enforces access as well as the API.
- **Evaluation set:** 50–100 labelled sample reviews to measure the checker's precision and recall, and tune prompts against them before changing models.
- **Bias analytics across the team:** detect patterns over many reviews (for example, harsher teamwork scores for one group, or one employee always getting shorter comments) rather than one review at a time.
- **Employee side of the conversation:** let employees acknowledge a review, reply, or self-assess before it's finalised, and have AI prepare 1:1 agendas from both sides.
- **Streaming and an audit trail:** stream drafts token by token, and keep version history of edited reviews, recording which parts were AI-drafted.

**Other remarks**
- **How to try it:** on the login page, pick **Ananya Mehta** (manager), choose any employee marked *Pending*, type a few rough notes and click **Draft comment**, then **Submit**. Sign out and pick that employee to see their timeline and AI growth summary.
- The app is preloaded with 6 months of demo reviews (July–December 2026), and 14 employees are still pending for December, so there is something to review.
- AI runs on Groq's free tier (`openai/gpt-oss-120b`). The model is set by an environment variable, so it can switch to Gemini without code changes.
- Security: all database access runs on the server, Supabase Row Level Security blocks the public key, and the AI key never reaches the browser.

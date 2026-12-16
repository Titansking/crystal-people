// Seeds realistic demo reviews: the last 5 months for all 20 employees, plus
// the current month for a few (the rest are left "pending" for the manager).
// Usage: npm run seed            (inserts / updates demo rows)
//        npm run seed -- --reset (deletes all reviews + AI summaries first)
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (run with: node --env-file=.env.local scripts/seed.mjs)");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const MANAGER_ID = "m-01";

// Deterministic PRNG so the seed is reproducible.
let state = 42;
const rand = () => ((state = (state * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const clamp = (n) => Math.max(1, Math.min(5, Math.round(n)));

function monthKey(d) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}
const now = new Date();
const months = Array.from({ length: 6 }, (_, i) =>
  monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1))),
); // oldest → current

// Trajectories: [start, end] per dimension (quality, attendance, teamwork).
const profiles = {
  rising: [[2.4, 4.2], [3, 4], [2.8, 4]],
  steadyHigh: [[4.4, 4.6], [4.6, 4.8], [4.2, 4.6]],
  steadyMid: [[3, 3.3], [3.2, 3.4], [3, 3.2]],
  attendanceSlip: [[4, 4], [4.4, 2.2], [3.8, 3.6]],
  qualityDip: [[4.2, 2.6], [4, 4], [3.8, 3.4]],
  teamPlayer: [[3, 3.6], [3.8, 4], [4.6, 5]],
  loneWolf: [[4.6, 4.6], [4, 4.2], [2.4, 2.8]],
  recovering: [[3.6, 4], [2.2, 4.2], [3, 3.6]],
};
const assignment = [
  "steadyHigh", "rising", "attendanceSlip", "steadyMid", "teamPlayer",
  "steadyHigh", "loneWolf", "qualityDip", "rising", "steadyMid",
  "teamPlayer", "recovering", "steadyMid", "rising", "loneWolf",
  "attendanceSlip", "steadyMid", "steadyHigh", "qualityDip", "recovering",
];

const lines = {
  output_quality: {
    low: [
      "Several deliverables this month needed rework before they could go out, including two reports returned for missing figures.",
      "Accuracy slipped this month: I found errors in the reconciliation sheets that a final self-check would have caught.",
      "Work is often submitted incomplete, which pushes correction effort onto reviewers.",
    ],
    mid: [
      "Your work is generally accurate and complete, though a couple of tasks needed small corrections after review.",
      "Output met the expected standard; the next step is catching edge cases before handing work over.",
      "Deliverables were on time and mostly correct; one summary sheet needed a second pass for formatting and totals.",
    ],
    high: [
      "The quality of your work was excellent — deliverables arrived complete, well checked and ready to use.",
      "Your reports were accurate and clearly structured; stakeholders used them without needing follow-up questions.",
      "You consistently hand over work that needs no rework, and you documented the process for others.",
    ],
  },
  attendance: {
    low: [
      "Attendance was a concern: you were late to the morning stand-up on several days and missed one client call without notice.",
      "There were multiple unplanned absences this month that were not communicated in advance, which left gaps in cover.",
    ],
    mid: [
      "Attendance was acceptable, with a few late starts; please flag any delays on the team channel early.",
      "You were mostly on time and available, with one or two late arrivals.",
      "Availability was fine overall, though you joined two client calls a few minutes late.",
    ],
    high: [
      "You were punctual and reliably available throughout the month, including during the busy close period.",
      "Attendance has been dependable — always on time, and you planned your leave well in advance.",
    ],
  },
  teamwork: {
    low: [
      "Collaboration needs work: you tend to work in isolation and teammates were not kept informed about shared tasks.",
      "There were moments where feedback from colleagues was dismissed in meetings; I would like to see more openness to input.",
    ],
    mid: [
      "You collaborate well when asked, and could take more initiative in helping teammates who are stuck.",
      "Teamwork was solid; sharing progress updates more proactively would help the rest of the team plan.",
      "You worked well with the team on the month-end tasks; speaking up earlier when you are blocked would help.",
    ],
    high: [
      "You were a real asset to the team — you onboarded our new joiner and regularly helped others unblock their work.",
      "Colleagues frequently mention how helpful you are; your handover notes and willingness to pair made a visible difference.",
    ],
  },
};
const labels = { output_quality: "output quality", attendance: "attendance", teamwork: "teamwork" };
const focus = {
  output_quality: "For next month, please run a short self-review checklist before submitting each deliverable.",
  attendance: "For next month, I expect on-time arrival every day and advance notice for any planned absence.",
  teamwork: "For next month, please share a brief weekly update with the team and offer help on at least one shared task.",
};
const level = (s) => (s <= 2 ? "low" : s === 3 ? "mid" : "high");

let lastUsed = {};
function comment(scores, prev) {
  const dims = ["output_quality", "attendance", "teamwork"];
  if (!prev) lastUsed = {};
  const parts = dims.map((d) => {
    const pool = lines[d][level(scores[d])].filter((l) => l !== lastUsed[d]);
    return (lastUsed[d] = pick(pool));
  });
  for (const d of dims) {
    if (prev && scores[d] - prev[d] >= 1) parts.push(`Good to see your ${labels[d]} improve since last month.`);
    if (prev && prev[d] - scores[d] >= 2) parts.push(`Your ${labels[d]} dropped noticeably compared with last month, and we should discuss what changed.`);
  }
  const lowest = dims.reduce((a, b) => (scores[b] < scores[a] ? b : a));
  parts.push(scores[lowest] <= 3 ? focus[lowest] : "Keep up the strong work, and consider mentoring a newer colleague next month.");
  return parts.join(" ");
}

const rows = [];
assignment.forEach((profile, i) => {
  const employeeId = `e-${String(i + 1).padStart(2, "0")}`;
  const traj = profiles[profile];
  // Current month reviewed for the first 6 employees only.
  const count = i < 6 ? 6 : 5;
  let prev = null;
  for (let m = 0; m < count; m++) {
    const t = m / 5;
    const [q, a, tw] = traj.map(([s, e]) => clamp(s + (e - s) * t + (rand() - 0.5) * 0.9));
    const scores = { output_quality: q, attendance: a, teamwork: tw };
    const reviewedAt = new Date(Date.UTC(Number(months[m].slice(0, 4)), Number(months[m].slice(5, 7)) - 1, 26, 10));
    const ts = (reviewedAt > now ? now : reviewedAt).toISOString();
    rows.push({
      employee_id: employeeId,
      manager_id: MANAGER_ID,
      review_month: months[m],
      ...scores,
      comment: comment(scores, prev),
      created_at: ts,
      updated_at: ts,
    });
    prev = scores;
  }
});

if (process.argv.includes("--reset")) {
  await db.from("ai_summaries").delete().neq("employee_id", "");
  const { error } = await db.from("reviews").delete().neq("employee_id", "");
  if (error) throw error;
  console.log("Cleared existing reviews and summaries.");
}

const { error } = await db.from("reviews").upsert(rows, { onConflict: "employee_id,review_month" });
if (error) {
  console.error("Seed failed:", error.message);
  process.exit(1);
}
console.log(`Seeded ${rows.length} reviews across ${months[0]} → ${months[5]}.`);

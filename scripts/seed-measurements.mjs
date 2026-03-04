// Seed realistic body measurements for risa.lopes08@gmail.com
// Run: node scripts/seed-measurements.mjs

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://wxjbgjmlmllepsrttqdl.supabase.co";
const SUPABASE_ANON_KEY =
  "sb_publishable_pyT2MGUzUhP8OXdNq6rMMg_yzUiHnq9";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ─── Sign in as the client ──────────────────────────────────────────────────
const EMAIL = "risa.lopes08@gmail.com";
const PASSWORD = process.argv[2]; // pass password as first arg

if (!PASSWORD) {
  console.error("Usage: node scripts/seed-measurements.mjs <password>");
  process.exit(1);
}

const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
  email: EMAIL,
  password: PASSWORD,
});

if (authError) {
  console.error("Auth error:", authError.message);
  process.exit(1);
}

const userId = authData.user.id;
console.log(`Signed in as ${EMAIL} (id: ${userId})`);

// ─── Delete existing measurements ───────────────────────────────────────────
const { error: delError } = await supabase
  .from("body_measurements")
  .delete()
  .eq("client_id", userId);

if (delError) {
  console.error("Delete error:", delError.message);
  process.exit(1);
}
console.log("Deleted existing measurements.");

// ─── Generate 26 weeks of data (every Monday for last 6 months) ─────────────
// Starting values — young woman, slight weight loss goal
const START = {
  weight_kg: 68.4,
  chest_cm: 91.0,
  waist_cm: 74.5,
  abdomen_cm: 83.0,
  hip_cm: 99.0,
  left_arm_cm: 29.5,
  right_arm_cm: 30.0,
  left_thigh_cm: 57.0,
  right_thigh_cm: 57.5,
  left_calf_cm: 37.0,
  right_calf_cm: 37.2,
};

// Weekly trends (realistic: mostly small drops, occasional plateaus)
// Weight loss ~5kg over 6 months, some muscle gain
const WEEKLY_TRENDS = {
  weight_kg:    -0.22,  // ~5.7kg over 26 weeks
  chest_cm:     -0.05,  // slight decrease
  waist_cm:     -0.18,  // good waist reduction
  abdomen_cm:   -0.22,  // main focus area
  hip_cm:       -0.12,  // slow reduction
  left_arm_cm:  +0.04,  // slight muscle gain
  right_arm_cm: +0.04,
  left_thigh_cm:-0.08,
  right_thigh_cm:-0.08,
  left_calf_cm: +0.02,
  right_calf_cm:+0.02,
};

// Small random noise per measurement
function noise(scale) {
  return (Math.random() - 0.5) * 2 * scale;
}

const rows = [];
const today = new Date();
// Go back 26 weeks (182 days), find the nearest Monday
const startDate = new Date(today);
startDate.setDate(startDate.getDate() - 182);
// Align to Monday
const dayOfWeek = startDate.getDay(); // 0=Sun
const toMonday = dayOfWeek === 0 ? 1 : (8 - dayOfWeek) % 7;
startDate.setDate(startDate.getDate() + toMonday);

for (let week = 0; week < 26; week++) {
  const date = new Date(startDate);
  date.setDate(startDate.getDate() + week * 7);
  if (date > today) break;

  const row = {
    client_id: userId,
    measured_at: date.toISOString(),
    notes: null,
    photo_front_url: null,
    photo_side_url: null,
    photo_back_url: null,
  };

  for (const [key, trend] of Object.entries(WEEKLY_TRENDS)) {
    const noiseScale = key === "weight_kg" ? 0.3 : 0.5;
    const raw = START[key] + trend * week + noise(noiseScale);
    row[key] = parseFloat(raw.toFixed(1));
  }

  rows.push(row);
}

console.log(`Inserting ${rows.length} weekly measurements...`);

const { error: insertError } = await supabase
  .from("body_measurements")
  .insert(rows);

if (insertError) {
  console.error("Insert error:", insertError.message);
  process.exit(1);
}

console.log(`Done! Inserted ${rows.length} measurements from ${rows[0].measured_at.split("T")[0]} to ${rows[rows.length-1].measured_at.split("T")[0]}`);
console.log("\nSummary:");
const first = rows[0];
const last = rows[rows.length - 1];
console.log(`  Weight: ${first.weight_kg}kg → ${last.weight_kg}kg (${(last.weight_kg - first.weight_kg).toFixed(1)}kg)`);
console.log(`  Waist:  ${first.waist_cm}cm → ${last.waist_cm}cm`);
console.log(`  Hips:   ${first.hip_cm}cm → ${last.hip_cm}cm`);

await supabase.auth.signOut();

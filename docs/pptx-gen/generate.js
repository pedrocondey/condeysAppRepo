/**
 * FitApp – High-Level Technical Documentation
 * 5-slide deck generated with PptxGenJS
 *
 * Design: Dark-first, orange accent (#FF5A00), matching app palette.
 * Color Palette:
 *   bg_dark   : 0F0F0F
 *   surface   : 1A1A1A
 *   surface2  : 252525
 *   accent    : FF5A00
 *   white     : FFFFFF
 *   text_sec  : A0A0A0
 *   text_muted: 606060
 *   success   : 22C55E
 *   teal      : 0D9488
 */

const pptxgen = require("pptxgenjs");

const C = {
  bg:        "0F0F0F",
  surface:   "1A1A1A",
  surface2:  "252525",
  surface3:  "2A2A2A",
  accent:    "FF5A00",
  accentDim: "CC4800",
  white:     "FFFFFF",
  sec:       "A0A0A0",
  muted:     "606060",
  success:   "22C55E",
  warning:   "F59E0B",
  error:     "EF4444",
  teal:      "0D9488",
  blue:      "3B82F6",
};

// ─── Helper: dot grid background ─────────────────────────────────────────────
function addDotGrid(slide) {
  // Decorative accent bar on left edge
  slide.addShape("rect", {
    x: 0, y: 0, w: 0.06, h: 5.625,
    fill: { color: C.accent },
    line: { color: C.accent }
  });
}

// ─── Helper: section pill label ──────────────────────────────────────────────
function addSectionPill(slide, label, x, y) {
  slide.addShape("rect", {
    x, y, w: 1.6, h: 0.26,
    fill: { color: C.accent },
    rectRadius: 0.06,
    line: { color: C.accent }
  });
  slide.addText(label.toUpperCase(), {
    x, y, w: 1.6, h: 0.26,
    fontSize: 7, bold: true, color: C.white,
    align: "center", valign: "middle", margin: 0,
    charSpacing: 2
  });
}

// ─── Helper: card box ────────────────────────────────────────────────────────
function addCard(slide, x, y, w, h, opts = {}) {
  slide.addShape("rect", {
    x, y, w, h,
    fill: { color: opts.color || C.surface },
    line: { color: opts.border || C.surface2, width: 1 },
    shadow: { type: "outer", color: "000000", blur: 8, offset: 2, angle: 135, opacity: 0.25 }
  });
}

// ─── Helper: accent left border card ────────────────────────────────────────
function addAccentCard(slide, x, y, w, h, accentColor) {
  addCard(slide, x, y, w, h, { color: C.surface });
  slide.addShape("rect", {
    x, y, w: 0.05, h,
    fill: { color: accentColor || C.accent },
    line: { color: accentColor || C.accent }
  });
}

// ─── Helper: stat block ──────────────────────────────────────────────────────
function addStatBlock(slide, x, y, number, label, color) {
  addCard(slide, x, y, 2.1, 1.1);
  slide.addText(number, {
    x, y: y + 0.1, w: 2.1, h: 0.6,
    fontSize: 34, bold: true, color: color || C.accent,
    align: "center", valign: "middle", margin: 0
  });
  slide.addText(label, {
    x, y: y + 0.72, w: 2.1, h: 0.3,
    fontSize: 9.5, color: C.sec,
    align: "center", valign: "top", margin: 0
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// SLIDE 1 – Title / Overview
// ═════════════════════════════════════════════════════════════════════════════
function slide1(pres) {
  const s = pres.addSlide();
  s.background = { color: C.bg };

  // Large orange vertical accent bar
  s.addShape("rect", {
    x: 0, y: 0, w: 0.06, h: 5.625,
    fill: { color: C.accent }, line: { color: C.accent }
  });

  // Big decorative circle (bottom right)
  s.addShape("ellipse", {
    x: 7.2, y: 2.8, w: 4.5, h: 4.5,
    fill: { color: C.accent, transparency: 88 },
    line: { color: C.accent, transparency: 70, width: 1 }
  });
  s.addShape("ellipse", {
    x: 7.9, y: 3.3, w: 3.2, h: 3.2,
    fill: { color: C.accent, transparency: 93 },
    line: { color: C.accent, transparency: 80, width: 1 }
  });

  // Eyebrow pill
  addSectionPill(s, "Technical Documentation", 0.65, 0.6);

  // App name
  s.addText("FitApp", {
    x: 0.65, y: 0.95, w: 8, h: 1.2,
    fontSize: 72, bold: true, color: C.white,
    fontFace: "Arial Black", align: "left", margin: 0
  });

  // Subtitle
  s.addText("A role-based fitness platform for Admins,\nPersonal Trainers and Clients", {
    x: 0.65, y: 2.2, w: 6.5, h: 0.85,
    fontSize: 16, color: C.sec, align: "left", margin: 0
  });

  // 4 stack pills
  const pills = [
    { label: "React Native + Expo", color: C.teal },
    { label: "Supabase (PG + RLS)", color: C.blue },
    { label: "NativeWind v4", color: "8B5CF6" },
    { label: "TanStack Query v5", color: C.warning }
  ];
  pills.forEach((p, i) => {
    const px = 0.65 + i * 2.3;
    s.addShape("rect", {
      x: px, y: 3.3, w: 2.1, h: 0.38,
      fill: { color: p.color, transparency: 78 },
      line: { color: p.color, transparency: 50, width: 1 },
      rectRadius: 0.07
    });
    s.addText(p.label, {
      x: px, y: 3.3, w: 2.1, h: 0.38,
      fontSize: 10, color: C.white, bold: true,
      align: "center", valign: "middle", margin: 0
    });
  });

  // Bottom strip
  s.addShape("rect", {
    x: 0, y: 5.18, w: 10, h: 0.445,
    fill: { color: C.surface }, line: { color: C.surface }
  });
  s.addText("High-Level Technical Overview  ·  2026", {
    x: 0.65, y: 5.2, w: 9, h: 0.38,
    fontSize: 10, color: C.muted, align: "left", margin: 0
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// SLIDE 2 – Tech Stack & Project Structure
// ═════════════════════════════════════════════════════════════════════════════
function slide2(pres) {
  const s = pres.addSlide();
  s.background = { color: C.bg };
  addDotGrid(s);

  // Title
  addSectionPill(s, "01 · Architecture", 0.3, 0.28);
  s.addText("Tech Stack & Project Structure", {
    x: 0.25, y: 0.58, w: 9.5, h: 0.65,
    fontSize: 28, bold: true, color: C.white,
    fontFace: "Arial", align: "left", margin: 0
  });

  // ── Left column: Stack layers ────────────────────────────────────────────
  const layers = [
    { label: "Routing", value: "Expo Router v4  (file-based routes)", color: C.teal },
    { label: "UI / Styling", value: "React Native + NativeWind v4 (Tailwind)", color: "8B5CF6" },
    { label: "State", value: "TanStack Query v5  +  useAuth hook", color: C.warning },
    { label: "Backend", value: "Supabase  (PostgreSQL · Auth · RLS · Storage)", color: C.blue },
    { label: "Runtime", value: "Expo SDK 52  ·  Node.js v20  ·  TypeScript", color: C.success },
  ];

  layers.forEach((l, i) => {
    const cy = 1.42 + i * 0.74;
    addAccentCard(s, 0.25, cy, 4.55, 0.58, l.color);
    s.addText(l.label, {
      x: 0.4, y: cy + 0.05, w: 1.1, h: 0.25,
      fontSize: 9, bold: true, color: l.color, align: "left", margin: 0
    });
    s.addText(l.value, {
      x: 0.4, y: cy + 0.28, w: 4.25, h: 0.22,
      fontSize: 10.5, color: C.sec, align: "left", margin: 0
    });
  });

  // ── Right column: Folder tree ─────────────────────────────────────────────
  addCard(s, 5.1, 1.28, 4.6, 3.92, { color: C.surface, border: C.surface2 });
  s.addText("app/", {
    x: 5.25, y: 1.38, w: 4.3, h: 0.32,
    fontSize: 11.5, bold: true, color: C.accent, fontFace: "Consolas", margin: 0
  });

  const tree = [
    { text: "  (auth)/          login · register", indent: false },
    { text: "  (admin)/         exercises · invite", indent: false },
    { text: "  (pt)/            clients · workouts · agenda", indent: false },
    { text: "  (client)/        home · workout · progress", indent: false },
    { text: "  index.tsx        role-based router", indent: false },
    { text: " ", indent: false },
    { text: "components/   hooks/   lib/", indent: false },
    { text: "types/        supabase/   assets/", indent: false },
  ];

  tree.forEach((t, i) => {
    s.addText(t.text, {
      x: 5.25, y: 1.78 + i * 0.38,
      w: 4.3, h: 0.34,
      fontSize: 10, color: i < 5 ? C.white : C.sec,
      fontFace: "Consolas", margin: 0, align: "left"
    });
  });

  // Footer
  s.addText("Single Expo App · iOS · Android · Web (react-native-web)", {
    x: 0.25, y: 5.3, w: 9.5, h: 0.2,
    fontSize: 9, color: C.muted, align: "left", margin: 0
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// SLIDE 3 – Data Model
// ═════════════════════════════════════════════════════════════════════════════
function slide3(pres) {
  const s = pres.addSlide();
  s.background = { color: C.bg };
  addDotGrid(s);

  addSectionPill(s, "02 · Data Model", 0.3, 0.28);
  s.addText("Database Schema (14 Tables)", {
    x: 0.25, y: 0.58, w: 9.5, h: 0.65,
    fontSize: 28, bold: true, color: C.white,
    fontFace: "Arial", align: "left", margin: 0
  });

  // ── Entity cards in 2-column grid ──────────────────────────────────────────
  const entities = [
    { name: "profiles",          desc: "Users (admin · PT · client), role enum, avatar",         color: C.accent },
    { name: "invitations",       desc: "Token-based sign-up (email, role, expires_at)",            color: C.teal },
    { name: "exercises",         desc: "Exercise library — muscle_groups[], difficulty, video_url", color: "8B5CF6" },
    { name: "workout_plans",     desc: "PT plans (template or client-specific), is_active",        color: C.blue },
    { name: "workout_days",      desc: "Day groupings inside a plan (day_number, name)",            color: C.warning },
    { name: "workout_day_exercises", desc: "Exercises per day — exercisedb_id · sets · reps · rest_seconds", color: C.success },
    { name: "workout_exercise_logs", desc: "Client progress — reps_done · weight_kg · date",      color: C.teal },
    { name: "body_measurements", desc: "Anthropometric data + photo references per session",       color: "8B5CF6" },
    { name: "anamneses",         desc: "8-section health assessment per client",                   color: C.accent },
    { name: "pt_sessions",       desc: "Scheduled training/evaluation sessions (status, type)",    color: C.blue },
  ];

  const cols = [0.25, 5.1];
  const rows = [1.38, 2.0, 2.62, 3.24, 3.86];

  entities.forEach((e, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = cols[col];
    const cy = rows[row];

    addCard(s, cx, cy, 4.6, 0.52, { color: C.surface, border: C.surface2 });
    // color dot
    s.addShape("ellipse", {
      x: cx + 0.14, y: cy + 0.17, w: 0.18, h: 0.18,
      fill: { color: e.color }, line: { color: e.color }
    });
    s.addText(e.name, {
      x: cx + 0.42, y: cy + 0.05, w: 4.0, h: 0.22,
      fontSize: 10.5, bold: true, color: C.white,
      fontFace: "Consolas", margin: 0, align: "left"
    });
    s.addText(e.desc, {
      x: cx + 0.42, y: cy + 0.28, w: 4.0, h: 0.2,
      fontSize: 9, color: C.sec, margin: 0, align: "left"
    });
  });

  // Footer note
  s.addText("+ client_profiles · client_plans · client_files (support tables)  ·  All tables protected by Row-Level Security", {
    x: 0.25, y: 5.3, w: 9.5, h: 0.2,
    fontSize: 8.5, color: C.muted, align: "left", margin: 0
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// SLIDE 4 – Roles, Auth Flow & Access Control
// ═════════════════════════════════════════════════════════════════════════════
function slide4(pres) {
  const s = pres.addSlide();
  s.background = { color: C.bg };
  addDotGrid(s);

  addSectionPill(s, "03 · Auth & Access Control", 0.3, 0.28);
  s.addText("Roles, Authentication & RLS", {
    x: 0.25, y: 0.58, w: 9.5, h: 0.65,
    fontSize: 28, bold: true, color: C.white,
    fontFace: "Arial", align: "left", margin: 0
  });

  // ── 3 Role cards ────────────────────────────────────────────────────────
  const roles = [
    {
      role: "Admin",
      color: C.accent,
      items: ["Manages exercise library", "Creates & sends invitations", "Views all users & stats"]
    },
    {
      role: "Personal Trainer",
      color: C.teal,
      items: ["Invites & manages clients", "Creates workout plans", "Tracks sessions & measurements"]
    },
    {
      role: "Client",
      color: C.blue,
      items: ["Views assigned workout", "Logs reps & weight", "Tracks body measurements"]
    },
  ];

  roles.forEach((r, i) => {
    const cx = 0.25 + i * 3.25;
    // Card bg
    addCard(s, cx, 1.42, 3.0, 2.0, { color: C.surface });
    // Top color bar
    s.addShape("rect", {
      x: cx, y: 1.42, w: 3.0, h: 0.08,
      fill: { color: r.color }, line: { color: r.color }
    });
    // Role label
    s.addText(r.role, {
      x: cx + 0.15, y: 1.55, w: 2.7, h: 0.35,
      fontSize: 14, bold: true, color: r.color,
      align: "left", margin: 0
    });
    // Items
    r.items.forEach((item, j) => {
      s.addText("→  " + item, {
        x: cx + 0.15, y: 1.97 + j * 0.39,
        w: 2.7, h: 0.34,
        fontSize: 10.5, color: C.sec, align: "left", margin: 0
      });
    });
  });

  // ── Auth flow ────────────────────────────────────────────────────────────
  s.addText("Authentication Flow", {
    x: 0.25, y: 3.56, w: 9.5, h: 0.32,
    fontSize: 12, bold: true, color: C.white, align: "left", margin: 0
  });

  const steps = [
    { n: "1", text: "Admin / PT sends invite\n(email + role token)", color: C.accent },
    { n: "2", text: "User registers with\ninvitation_token", color: C.warning },
    { n: "3", text: "SQL trigger creates\nprofile + assigns role", color: C.teal },
    { n: "4", text: "JWT stored in\nSecureStore (native)", color: C.blue },
    { n: "5", text: "useAuth() hydrates\nrole → route guard", color: C.success },
  ];

  steps.forEach((step, i) => {
    const sx = 0.25 + i * 1.95;
    // Step circle
    s.addShape("ellipse", {
      x: sx + 0.68, y: 3.96, w: 0.44, h: 0.44,
      fill: { color: step.color, transparency: 20 },
      line: { color: step.color }
    });
    s.addText(step.n, {
      x: sx + 0.68, y: 3.96, w: 0.44, h: 0.44,
      fontSize: 12, bold: true, color: C.white,
      align: "center", valign: "middle", margin: 0
    });
    s.addText(step.text, {
      x: sx, y: 4.46, w: 1.8, h: 0.72,
      fontSize: 9, color: C.sec, align: "center",
      valign: "top", margin: 0
    });
    // Arrow between steps
    if (i < steps.length - 1) {
      s.addShape("rect", {
        x: sx + 1.74, y: 4.16, w: 0.28, h: 0.04,
        fill: { color: C.muted }, line: { color: C.muted }
      });
    }
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// SLIDE 5 – Data Flow, Key Integrations & Developer Notes
// ═════════════════════════════════════════════════════════════════════════════
function slide5(pres) {
  const s = pres.addSlide();
  s.background = { color: C.bg };

  // Full-width accent bar on top
  s.addShape("rect", {
    x: 0, y: 0, w: 10, h: 0.06,
    fill: { color: C.accent }, line: { color: C.accent }
  });
  // Left accent bar
  s.addShape("rect", {
    x: 0, y: 0, w: 0.06, h: 5.625,
    fill: { color: C.accent }, line: { color: C.accent }
  });

  addSectionPill(s, "04 · Data Flow & Integrations", 0.3, 0.28);
  s.addText("Runtime Architecture", {
    x: 0.25, y: 0.58, w: 9.5, h: 0.65,
    fontSize: 28, bold: true, color: C.white,
    fontFace: "Arial", align: "left", margin: 0
  });

  // ── Left column: Data flow steps ─────────────────────────────────────────
  const flows = [
    { step: "01", title: "PT creates plan",          body: "workout_plans → workout_days\n→ workout_day_exercises",              color: C.accent },
    { step: "02", title: "Assign to client",          body: "client_plans table links\nplan ↔ client",                           color: C.teal },
    { step: "03", title: "Client logs session",       body: "workout_exercise_logs\nreps_done · weight_kg · date",               color: C.blue },
    { step: "04", title: "PT tracks progress",        body: "Query exercise_logs by client\nbody_measurements timeline",          color: C.success },
  ];

  flows.forEach((f, i) => {
    const cy = 1.42 + i * 0.96;
    addCard(s, 0.25, cy, 4.55, 0.78, { color: C.surface });
    s.addText(f.step, {
      x: 0.35, y: cy + 0.08, w: 0.52, h: 0.52,
      fontSize: 18, bold: true, color: f.color,
      align: "center", valign: "middle", margin: 0
    });
    s.addShape("rect", {
      x: 0.92, y: cy + 0.1, w: 0.04, h: 0.58,
      fill: { color: f.color, transparency: 60 },
      line: { color: f.color, transparency: 60 }
    });
    s.addText(f.title, {
      x: 1.06, y: cy + 0.06, w: 3.6, h: 0.28,
      fontSize: 11, bold: true, color: C.white, align: "left", margin: 0
    });
    s.addText(f.body, {
      x: 1.06, y: cy + 0.34, w: 3.6, h: 0.38,
      fontSize: 9.5, color: C.sec, align: "left", margin: 0,
      fontFace: "Consolas"
    });
  });

  // ── Right column: Key integrations & metrics ──────────────────────────────
  // ExerciseDB card
  addAccentCard(s, 5.1, 1.42, 4.6, 1.0, C.warning);
  s.addText("ExerciseDB.io API", {
    x: 5.28, y: 1.5, w: 4.25, h: 0.3,
    fontSize: 12, bold: true, color: C.warning, align: "left", margin: 0
  });
  s.addText([
    { text: "300+ exercises", options: { bold: true, color: C.white } },
    { text: "  ·  paginated (20/page)  ·  300 cached locally (3×100, 500ms delay between batches)", options: { color: C.sec } }
  ], {
    x: 5.28, y: 1.82, w: 4.25, h: 0.4,
    fontSize: 9.5, align: "left", margin: 0
  });
  s.addText("Search by name · muscles · body part", {
    x: 5.28, y: 2.2, w: 4.25, h: 0.18,
    fontSize: 9, color: C.muted, align: "left", margin: 0
  });

  // Supabase card
  addAccentCard(s, 5.1, 2.58, 4.6, 1.0, C.blue);
  s.addText("Supabase Platform", {
    x: 5.28, y: 2.66, w: 4.25, h: 0.3,
    fontSize: 12, bold: true, color: C.blue, align: "left", margin: 0
  });
  s.addText([
    { text: "Auth  ", options: { bold: true, color: C.white } },
    { text: "email/password  ·  ", options: { color: C.sec } },
    { text: "Storage  ", options: { bold: true, color: C.white } },
    { text: "client files  ·  ", options: { color: C.sec } },
    { text: "DB  ", options: { bold: true, color: C.white } },
    { text: "PostgreSQL + 14 tables", options: { color: C.sec } },
  ], {
    x: 5.28, y: 2.98, w: 4.25, h: 0.4,
    fontSize: 9.5, align: "left", margin: 0
  });
  s.addText("JWT stored in expo-secure-store (iOS/Android) · localStorage (Web)", {
    x: 5.28, y: 3.36, w: 4.25, h: 0.18,
    fontSize: 9, color: C.muted, align: "left", margin: 0
  });

  // Key metrics
  s.addText("Key Stats", {
    x: 5.1, y: 3.68, w: 4.6, h: 0.28,
    fontSize: 11, bold: true, color: C.white, align: "left", margin: 0
  });

  const stats = [
    { n: "14", l: "DB Tables", c: C.accent },
    { n: "3", l: "User Roles", c: C.teal },
    { n: "25", l: "Screen Files", c: C.blue },
    { n: "RLS", l: "All Tables", c: C.success },
  ];

  stats.forEach((st, i) => {
    const sx = 5.1 + i * 1.16;
    addCard(s, sx, 4.0, 1.06, 0.9);
    s.addText(st.n, {
      x: sx, y: 4.04, w: 1.06, h: 0.45,
      fontSize: 22, bold: true, color: st.c,
      align: "center", valign: "middle", margin: 0
    });
    s.addText(st.l, {
      x: sx, y: 4.54, w: 1.06, h: 0.3,
      fontSize: 8.5, color: C.sec, align: "center", margin: 0
    });
  });

  // Footer
  s.addShape("rect", {
    x: 0, y: 5.18, w: 10, h: 0.445,
    fill: { color: C.surface }, line: { color: C.surface }
  });
  s.addText("FitApp · React Native + Expo + Supabase · 2026", {
    x: 0.25, y: 5.22, w: 9.5, h: 0.3,
    fontSize: 9, color: C.muted, align: "left", margin: 0
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN
// ═════════════════════════════════════════════════════════════════════════════
async function main() {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  pres.author = "FitApp";
  pres.title = "FitApp – High-Level Technical Documentation";
  pres.subject = "Technical Overview";

  slide1(pres);
  slide2(pres);
  slide3(pres);
  slide4(pres);
  slide5(pres);

  const outPath = "/Users/pedroconde/Desktop/fitmobileapp/docs/FitApp-Technical-Docs.pptx";
  await pres.writeFile({ fileName: outPath });
  console.log("✅ Generated:", outPath);
}

main().catch(err => {
  console.error("❌ Error:", err);
  process.exit(1);
});

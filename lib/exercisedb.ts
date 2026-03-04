import type { ExerciseDBExercise, ExerciseDBResponse } from "@/types/exercisedb";

const BASE_URL = "https://www.exercisedb.dev/api/v1";
const PAGE_SIZE = 20;

export async function fetchExercises(
  page = 0
): Promise<{ exercises: ExerciseDBExercise[]; totalPages: number }> {
  const params = new URLSearchParams({
    limit: String(PAGE_SIZE),
    offset: String(page * PAGE_SIZE),
  });

  const res = await fetch(`${BASE_URL}/exercises?${params}`);
  if (!res.ok) throw new Error("Erro ao carregar exercícios");

  const json: ExerciseDBResponse = await res.json();

  return {
    exercises: json.data,
    totalPages: json.metadata.totalPages,
  };
}

// Cache for all exercises (loaded progressively)
let exerciseCache: ExerciseDBExercise[] = [];
let cacheLoaded = false;

async function loadExerciseCache(): Promise<ExerciseDBExercise[]> {
  if (cacheLoaded) return exerciseCache;

  // Fetch sequentially to avoid rate limiting (3 pages of 100 with delays)
  const results: ExerciseDBExercise[] = [];
  for (let offset = 0; offset < 300; offset += 100) {
    if (offset > 0) {
      // Wait 500ms between requests to avoid 429
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    try {
      const res = await fetch(
        `${BASE_URL}/exercises?limit=100&offset=${offset}`
      );
      if (!res.ok) break; // Stop on error, use what we have
      const json: ExerciseDBResponse = await res.json();
      results.push(...json.data);
    } catch {
      break; // Stop on network error, use what we have
    }
  }

  exerciseCache = results;
  if (results.length > 0) cacheLoaded = true;
  return exerciseCache;
}

export async function searchExercises(
  query: string
): Promise<ExerciseDBExercise[]> {
  const all = await loadExerciseCache();
  const q = query.toLowerCase();
  return all.filter(
    (ex) =>
      ex.name.toLowerCase().includes(q) ||
      ex.targetMuscles.some((m) => m.toLowerCase().includes(q)) ||
      ex.bodyParts.some((b) => b.toLowerCase().includes(q))
  );
}

export async function fetchBodyParts(): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/bodyparts`);
  if (!res.ok) throw new Error("Erro ao carregar grupos musculares");
  const json = await res.json();
  // API returns { data: [{ name: "back" }, { name: "cardio" }, ...] }
  const data: Array<{ name: string }> = json.data ?? [];
  return data.map((item) => item.name).filter(Boolean) as string[];
}

export async function fetchExercisesByBodyPart(
  bodyPart: string
): Promise<ExerciseDBExercise[]> {
  // Fetch up to 3 pages of 100 to cover most body parts (back has 239 exercises).
  const pages = await Promise.all(
    [0, 100, 200].map((offset) =>
      fetch(`${BASE_URL}/bodyparts/${encodeURIComponent(bodyPart)}/exercises?limit=100&offset=${offset}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    )
  );

  const all: ExerciseDBExercise[] = [];
  for (const page of pages) {
    if (!page?.data?.length) break; // stop when a page comes back empty
    all.push(...(page.data as ExerciseDBExercise[]));
    if (page.data.length < 100) break; // last page — no need to fetch more
  }
  return all;
}

export function capitalise(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

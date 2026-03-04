import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { WorkoutExerciseLog } from "@/types/database";

// ─── Epley 1RM formula ────────────────────────────────────────────────────────

/** Estima 1RM via fórmula de Epley: weight × (1 + reps / 30) */
export function calcOneRM(weightKg: number, reps: number): number {
  return weightKg * (1 + reps / 30);
}

/** Melhor 1RM (Epley) de um conjunto de logs. Devolve null se sem dados válidos. */
export function calcBest1RM(logs: WorkoutExerciseLog[]): number | null {
  let best = 0;
  for (const l of logs) {
    if (l.weight_kg && l.reps_done && l.weight_kg > 0 && l.reps_done > 0) {
      const rm = calcOneRM(l.weight_kg, l.reps_done);
      if (rm > best) best = rm;
    }
  }
  return best > 0 ? parseFloat(best.toFixed(1)) : null;
}

/** Um ponto por session_date: o melhor 1RM nesse dia. Ordenado por data ASC. */
export function get1RMHistory(
  logs: WorkoutExerciseLog[]
): { date: string; oneRM: number }[] {
  const byDate = new Map<string, number>();
  for (const l of logs) {
    if (!l.weight_kg || !l.reps_done || l.weight_kg <= 0 || l.reps_done <= 0) continue;
    const rm = calcOneRM(l.weight_kg, l.reps_done);
    const existing = byDate.get(l.session_date) ?? 0;
    if (rm > existing) byDate.set(l.session_date, rm);
  }
  return Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, oneRM]) => ({ date, oneRM: parseFloat(oneRM.toFixed(1)) }));
}

export interface OneRMTrend {
  direction: "up" | "down" | "stable";
  pct: number; // variação percentual, ex: +5.2 ou -3.1
}

/** Tendência baseada na primeira vs última sessão do histórico. */
export function get1RMTrend(
  history: { date: string; oneRM: number }[]
): OneRMTrend | null {
  if (history.length < 2) return null;
  const first = history[0].oneRM;
  const last = history[history.length - 1].oneRM;
  const pct = parseFloat(((last - first) / first * 100).toFixed(1));
  return {
    direction: pct > 2 ? "up" : pct < -2 ? "down" : "stable",
    pct,
  };
}

/** Melhor 1RM médio (média dos melhores 1RMs de cada exercício) para um plano. */
export function getPlanAvg1RM(
  exerciseIds: string[],
  allLogs: WorkoutExerciseLog[]
): number | null {
  const bests: number[] = [];
  for (const id of exerciseIds) {
    const b = calcBest1RM(allLogs.filter((l) => l.workout_day_exercise_id === id));
    if (b !== null) bests.push(b);
  }
  if (!bests.length) return null;
  return parseFloat((bests.reduce((a, b) => a + b, 0) / bests.length).toFixed(1));
}

/**
 * Tendência do 1RM médio do plano: compara a média dos 1RMs da primeira sessão
 * vs a média dos 1RMs da última sessão, para todos os exercícios com ≥2 sessões.
 */
export function getPlanAvgTrend(
  exerciseIds: string[],
  allLogs: WorkoutExerciseLog[]
): OneRMTrend | null {
  const firsts: number[] = [];
  const lasts: number[] = [];
  for (const id of exerciseIds) {
    const history = get1RMHistory(allLogs.filter((l) => l.workout_day_exercise_id === id));
    if (history.length >= 2) {
      firsts.push(history[0].oneRM);
      lasts.push(history[history.length - 1].oneRM);
    }
  }
  if (!firsts.length) return null;
  const avgFirst = firsts.reduce((a, b) => a + b, 0) / firsts.length;
  const avgLast = lasts.reduce((a, b) => a + b, 0) / lasts.length;
  const pct = parseFloat(((avgLast - avgFirst) / avgFirst * 100).toFixed(1));
  return { direction: pct > 2 ? "up" : pct < -2 ? "down" : "stable", pct };
}

// ─── Fetch logs for one exercise ──────────────────────────────────────────────

export function useExerciseLogs(exerciseId: string | undefined) {
  return useQuery({
    queryKey: ["exercise-logs", exerciseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_exercise_logs")
        .select("*")
        .eq("workout_day_exercise_id", exerciseId!)
        .order("session_date", { ascending: false })
        .order("set_number", { ascending: true });
      if (error) throw error;
      return data as WorkoutExerciseLog[];
    },
    enabled: !!exerciseId,
  });
}

// ─── Fetch all logs for a set of exercise IDs (PT bulk view) ─────────────────

export function usePlanExerciseLogs(exerciseIds: string[]) {
  return useQuery({
    queryKey: ["plan-exercise-logs", exerciseIds.sort().join(",")],
    queryFn: async () => {
      if (!exerciseIds.length) return [] as WorkoutExerciseLog[];
      const { data, error } = await supabase
        .from("workout_exercise_logs")
        .select("*")
        .in("workout_day_exercise_id", exerciseIds)
        .order("session_date", { ascending: false })
        .order("set_number", { ascending: true });
      if (error) throw error;
      return data as WorkoutExerciseLog[];
    },
    enabled: exerciseIds.length > 0,
  });
}

// ─── Log an exercise session (per-set) ───────────────────────────────────────

interface SetEntry {
  set_number: number;
  reps_done: number | null;
  weight_kg: number | null;
  notes: string | null;
}

interface LogExerciseParams {
  workout_day_exercise_id: string;
  client_id: string;
  session_date: string; // "YYYY-MM-DD"
  sets: SetEntry[];
}

export function useLogExercise() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: LogExerciseParams) => {
      const rows = params.sets.map((s) => ({
        workout_day_exercise_id: params.workout_day_exercise_id,
        client_id: params.client_id,
        session_date: params.session_date,
        set_number: s.set_number,
        reps_done: s.reps_done,
        weight_kg: s.weight_kg,
        notes: s.notes,
      }));
      const { error } = await supabase
        .from("workout_exercise_logs")
        .upsert(rows, {
          onConflict: "workout_day_exercise_id,client_id,session_date,set_number",
        });
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["exercise-logs", vars.workout_day_exercise_id],
      });
      queryClient.invalidateQueries({
        queryKey: ["plan-exercise-logs"],
      });
      queryClient.invalidateQueries({
        queryKey: ["week-logs"],
      });
      queryClient.invalidateQueries({
        queryKey: ["previous-session"],
      });
    },
  });
}

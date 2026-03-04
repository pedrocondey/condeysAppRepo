import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { WorkoutExerciseLog } from "@/types/database";

/**
 * Busca os logs da sessão mais recente de um dado dia de treino.
 * Usado no treino ativo para preencher a coluna "Anterior".
 */
export function usePreviousSession(
  exerciseIds: string[],
  clientId: string | undefined
) {
  return useQuery({
    queryKey: ["previous-session", exerciseIds.sort().join(","), clientId],
    queryFn: async () => {
      if (!exerciseIds.length || !clientId) return [] as WorkoutExerciseLog[];

      // 1. Buscar a session_date mais recente para qualquer exercício deste dia
      const { data: latest } = await supabase
        .from("workout_exercise_logs")
        .select("session_date")
        .in("workout_day_exercise_id", exerciseIds)
        .eq("client_id", clientId)
        .order("session_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!latest) return [] as WorkoutExerciseLog[];

      // 2. Buscar todos os logs dessa sessão
      const { data: logs, error } = await supabase
        .from("workout_exercise_logs")
        .select("*")
        .in("workout_day_exercise_id", exerciseIds)
        .eq("client_id", clientId)
        .eq("session_date", latest.session_date)
        .order("set_number", { ascending: true });

      if (error) throw error;
      return (logs ?? []) as WorkoutExerciseLog[];
    },
    enabled: exerciseIds.length > 0 && !!clientId,
  });
}

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useWorkoutTimer } from "./useWorkoutTimer";
import { useRestTimer } from "./useRestTimer";
import { useLogExercise, calcOneRM, calcBest1RM } from "./useExerciseLogs";
import type { WorkoutDayExercise, WorkoutExerciseLog } from "@/types/database";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ActiveSetState {
  setNumber: number;
  reps: string;
  weight: string;
  isDone: boolean;
  previousReps: number | null;
  previousWeight: number | null;
}

export interface WorkoutSummary {
  totalDurationSeconds: number;
  exercisesCompleted: number;
  exercisesTotal: number;
  totalVolume: number;
  totalSets: number;
  prsBeaten: { exerciseName: string; old1RM: number; new1RM: number }[];
  volumeDelta: number | null;
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useActiveWorkout(
  exercises: WorkoutDayExercise[],
  previousLogs: WorkoutExerciseLog[],
  historicalLogs: WorkoutExerciseLog[],
  clientId: string
) {
  const { elapsed, startTime } = useWorkoutTimer();
  const restTimer = useRestTimer();
  const logExercise = useLogExercise();

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Mapa de sets por exercício
  const [setsMap, setSetsMap] = useState<Map<string, ActiveSetState[]>>(new Map());
  const initializedRef = useRef(false);

  // (Re-)inicializar quando exercícios ou previousLogs ficam disponíveis
  useEffect(() => {
    if (exercises.length === 0) return;
    // Só inicializar uma vez (ou re-inicializar se exercícios mudaram)
    if (initializedRef.current) return;
    initializedRef.current = true;

    const map = new Map<string, ActiveSetState[]>();
    for (const ex of exercises) {
      const prevForEx = previousLogs.filter(
        (l) => l.workout_day_exercise_id === ex.id
      );
      const sets: ActiveSetState[] = Array.from(
        { length: Math.max(ex.sets, 1) },
        (_, i) => {
          const prev = prevForEx.find((l) => l.set_number === i + 1);
          return {
            setNumber: i + 1,
            reps: "",
            weight: "",
            isDone: false,
            previousReps: prev?.reps_done ?? null,
            previousWeight: prev?.weight_kg ?? null,
          };
        }
      );
      map.set(ex.id, sets);
    }
    setSetsMap(map);
  }, [exercises, previousLogs]);

  // ── Derived state ──────────────────────────────────────────────────────────

  const currentExercise = exercises[selectedIndex] ?? exercises[0];

  const currentSets = useMemo(
    () => setsMap.get(currentExercise?.id) ?? [],
    [setsMap, currentExercise?.id]
  );

  const completedSetsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const [exId, sets] of setsMap) {
      map.set(exId, sets.filter((s) => s.isDone).length);
    }
    return map;
  }, [setsMap]);

  // ── Actions ────────────────────────────────────────────────────────────────

  const selectExercise = useCallback((index: number) => {
    setSelectedIndex(index);
  }, []);

  const updateSet = useCallback(
    (setIndex: number, field: "reps" | "weight", value: string) => {
      setSetsMap((prev) => {
        const next = new Map(prev);
        const exId = exercises[selectedIndex]?.id;
        if (!exId) return prev;
        const sets = [...(next.get(exId) ?? [])];
        sets[setIndex] = { ...sets[setIndex], [field]: value };
        next.set(exId, sets);
        return next;
      });
    },
    [exercises, selectedIndex]
  );

  const toggleSetDone = useCallback(
    (setIndex: number) => {
      setSetsMap((prev) => {
        const next = new Map(prev);
        const ex = exercises[selectedIndex];
        if (!ex) return prev;
        const sets = [...(next.get(ex.id) ?? [])];
        const wasDone = sets[setIndex].isDone;
        sets[setIndex] = { ...sets[setIndex], isDone: !wasDone };
        next.set(ex.id, sets);

        if (!wasDone) {
          // Acabou de marcar como done → rest timer
          if (ex.rest_seconds > 0) {
            restTimer.start(ex.rest_seconds);
          }
          // Auto-advance: se todas as séries deste exercício ficaram done
          const allDone = sets.every((s) => s.isDone);
          if (allDone && selectedIndex < exercises.length - 1) {
            setTimeout(() => setSelectedIndex((i) => i + 1), 600);
          }
        } else {
          restTimer.cancel();
        }

        return next;
      });
    },
    [exercises, selectedIndex, restTimer]
  );

  const copyPrevious = useCallback(
    (setIndex: number) => {
      setSetsMap((prev) => {
        const next = new Map(prev);
        const exId = exercises[selectedIndex]?.id;
        if (!exId) return prev;
        const sets = [...(next.get(exId) ?? [])];
        const s = sets[setIndex];
        sets[setIndex] = {
          ...s,
          reps: s.previousReps != null ? String(s.previousReps) : s.reps,
          weight: s.previousWeight != null ? String(s.previousWeight) : s.weight,
        };
        next.set(exId, sets);
        return next;
      });
    },
    [exercises, selectedIndex]
  );

  const addExtraSet = useCallback(() => {
    setSetsMap((prev) => {
      const next = new Map(prev);
      const exId = exercises[selectedIndex]?.id;
      if (!exId) return prev;
      const sets = [...(next.get(exId) ?? [])];
      sets.push({
        setNumber: sets.length + 1,
        reps: "",
        weight: "",
        isDone: false,
        previousReps: null,
        previousWeight: null,
      });
      next.set(exId, sets);
      return next;
    });
  }, [exercises, selectedIndex]);

  // ── Finish ─────────────────────────────────────────────────────────────────

  const todayISO = new Date().toISOString().split("T")[0];

  const finishWorkout = useCallback(async () => {
    setIsSaving(true);
    restTimer.cancel();

    // 1. Guardar logs
    const savePromises: Promise<void>[] = [];
    for (const ex of exercises) {
      const sets = setsMap.get(ex.id) ?? [];
      const doneSets = sets.filter((s) => s.isDone);
      if (doneSets.length === 0) continue;

      savePromises.push(
        logExercise.mutateAsync({
          workout_day_exercise_id: ex.id,
          client_id: clientId,
          session_date: todayISO,
          sets: doneSets.map((s) => ({
            set_number: s.setNumber,
            reps_done: s.reps.trim() ? parseInt(s.reps) : null,
            weight_kg: s.weight.trim() ? parseFloat(s.weight) : null,
            notes: null,
          })),
        })
      );
    }

    try {
      await Promise.all(savePromises);
    } catch {
      // Continua mesmo com erros parciais — os que foram guardados ficam
    }

    // 2. Calcular resumo
    const totalDurationSeconds = Math.floor((Date.now() - startTime) / 1000);
    let exercisesCompleted = 0;
    let totalVolume = 0;
    let totalSetsCount = 0;
    const prsBeaten: WorkoutSummary["prsBeaten"] = [];

    // Volume da sessão anterior
    let prevVolume = 0;
    for (const log of previousLogs) {
      prevVolume += (log.reps_done ?? 0) * (log.weight_kg ?? 0);
    }

    for (const ex of exercises) {
      const sets = setsMap.get(ex.id) ?? [];
      const doneSets = sets.filter((s) => s.isDone);
      if (doneSets.length > 0) exercisesCompleted++;
      totalSetsCount += doneSets.length;

      let todayBest = 0;
      for (const s of doneSets) {
        const reps = parseInt(s.reps) || 0;
        const weight = parseFloat(s.weight) || 0;
        totalVolume += reps * weight;
        if (reps > 0 && weight > 0) {
          const rm = calcOneRM(weight, reps);
          if (rm > todayBest) todayBest = rm;
        }
      }

      // PR check
      const historicalBest = calcBest1RM(
        historicalLogs.filter((l) => l.workout_day_exercise_id === ex.id)
      );
      if (todayBest > 0 && (historicalBest === null || todayBest > historicalBest)) {
        prsBeaten.push({
          exerciseName: ex.exercise_name,
          old1RM: historicalBest ?? 0,
          new1RM: parseFloat(todayBest.toFixed(1)),
        });
      }
    }

    const volumeDelta =
      prevVolume > 0
        ? parseFloat(
            (((totalVolume - prevVolume) / prevVolume) * 100).toFixed(1)
          )
        : null;

    setSummary({
      totalDurationSeconds,
      exercisesCompleted,
      exercisesTotal: exercises.length,
      totalVolume: parseFloat(totalVolume.toFixed(1)),
      totalSets: totalSetsCount,
      prsBeaten,
      volumeDelta,
    });
    setShowSummary(true);
    setIsSaving(false);
  }, [exercises, setsMap, clientId, previousLogs, historicalLogs, startTime, todayISO, logExercise, restTimer]);

  // ── Has unsaved data (for back-swipe protection) ───────────────────────────

  const hasUnsavedData = useMemo(() => {
    for (const sets of setsMap.values()) {
      if (sets.some((s) => s.isDone || s.reps.trim() || s.weight.trim())) {
        return true;
      }
    }
    return false;
  }, [setsMap]);

  return {
    // Timer
    elapsed,
    // Rest
    restRemaining: restTimer.remaining,
    isResting: restTimer.isActive,
    cancelRest: restTimer.cancel,
    // Navigation
    selectedIndex,
    exercises,
    currentExercise,
    currentSets,
    completedSetsMap,
    // Summary
    showSummary,
    summary,
    isSaving,
    hasUnsavedData,
    // Actions
    selectExercise,
    updateSet,
    toggleSetDone,
    copyPrevious,
    addExtraSet,
    finishWorkout,
  };
}

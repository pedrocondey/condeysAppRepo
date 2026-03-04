import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabase";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dumbbell, Calendar, X, ChevronDown, ChevronUp, Pencil, Play, Check, Lock, Clock, RotateCcw } from "lucide-react-native";
import { useTheme } from "@/context/ThemeContext";
import { router } from "expo-router";
import type { WorkoutPlan, WorkoutDay, WorkoutDayExercise, WorkoutExerciseLog } from "@/types/database";
import { capitalise } from "@/lib/exercisedb";
import {
  useExerciseLogs,
  usePlanExerciseLogs,
  useLogExercise,
  calcBest1RM,
  get1RMHistory,
  get1RMTrend,
  getPlanAvg1RM,
  getPlanAvgTrend,
  type OneRMTrend,
} from "@/hooks/useExerciseLogs";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Group logs by session_date. Logs must be pre-sorted session_date DESC, set_number ASC. */
function groupBySession(logs: WorkoutExerciseLog[]): [string, WorkoutExerciseLog[]][] {
  const map = new Map<string, WorkoutExerciseLog[]>();
  for (const log of logs) {
    const key = log.session_date;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(log);
  }
  return Array.from(map.entries());
}

function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h${m > 0 ? `${m.toString().padStart(2, "0")}m` : ""}`;
  return `${m}min`;
}

/** Emoji por grupo muscular */
const muscleEmoji: Record<string, string> = {
  chest: "🫁",
  back: "🔙",
  shoulders: "🏋️",
  upper_arms: "💪",
  lower_arms: "🤜",
  upper_legs: "🦵",
  lower_legs: "🦶",
  waist: "🔥",
  cardio: "❤️",
  neck: "🧣",
  // ExerciseDB body parts (in English)
  pectorals: "🫁",
  delts: "🏋️",
  biceps: "💪",
  triceps: "💪",
  lats: "🔙",
  traps: "🔙",
  glutes: "🍑",
  quads: "🦵",
  hamstrings: "🦵",
  calves: "🦶",
  abs: "🔥",
  forearms: "🤜",
  abductors: "🦵",
  adductors: "🦵",
  serratus_anterior: "🫁",
  levator_scapulae: "🔙",
  spine: "🔙",
  cardiovascular_system: "❤️",
};

function getMuscleLabel(muscle: string): string {
  const emoji = muscleEmoji[muscle.toLowerCase()] ?? "🎯";
  return `${emoji} ${capitalise(muscle)}`;
}

// ─── TrendBadge ───────────────────────────────────────────────────────────────

function TrendBadge({ trend }: { trend: OneRMTrend }) {
  const isUp = trend.direction === "up";
  const isDown = trend.direction === "down";
  const icon = isUp ? "↑" : isDown ? "↓" : "→";
  const color = isUp ? "#22c55e" : isDown ? "#ef4444" : "#A0A0A0";
  const bg = isUp ? "rgba(34,197,94,0.12)" : isDown ? "rgba(239,68,68,0.12)" : "rgba(255,255,255,0.06)";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: bg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
      <Text style={{ color, fontSize: 11, fontWeight: "700" }}>{icon}</Text>
      <Text style={{ color, fontSize: 10 }}>{Math.abs(trend.pct)}%</Text>
    </View>
  );
}

// ─── ExerciseLogModal ─────────────────────────────────────────────────────────

interface SetState {
  reps: string;
  weight: string;
  notes: string;
}

interface SetError {
  reps?: string;
  weight?: string;
}

interface LogModalProps {
  visible: boolean;
  exerciseId: string;
  exerciseName: string;
  totalSets: number;
  clientId: string;
  /** Date for this session — defaults to today when registering new */
  sessionDate: string;
  /** Pre-filled data when editing a past session */
  preloadedSets?: WorkoutExerciseLog[];
  onClose: () => void;
}

function ExerciseLogModal({
  visible,
  exerciseId,
  exerciseName,
  totalSets,
  clientId,
  sessionDate,
  preloadedSets,
  onClose,
}: LogModalProps) {
  const [sets, setSets] = useState<SetState[]>([]);
  const [errors, setErrors] = useState<SetError[]>([]);
  const logExercise = useLogExercise();

  // Reset / pre-fill whenever modal opens
  useEffect(() => {
    if (!visible) return;
    const n = Math.max(totalSets, 1);
    if (preloadedSets && preloadedSets.length > 0) {
      setSets(
        Array.from({ length: n }, (_, i) => {
          const ex = preloadedSets.find((l) => l.set_number === i + 1);
          return {
            reps: ex?.reps_done != null ? String(ex.reps_done) : "",
            weight: ex?.weight_kg != null ? String(ex.weight_kg) : "",
            notes: ex?.notes ?? "",
          };
        })
      );
    } else {
      setSets(Array.from({ length: n }, () => ({ reps: "", weight: "", notes: "" })));
    }
    setErrors([]);
  }, [visible]);

  function updateSet(idx: number, field: keyof SetState, value: string) {
    setSets((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
    // Clear error for that field when user types
    setErrors((prev) => {
      const next = [...prev];
      if (next[idx]) next[idx] = { ...next[idx], [field]: undefined };
      return next;
    });
  }

  function validate(): boolean {
    const newErrors: SetError[] = sets.map((s) => {
      const e: SetError = {};
      if (s.reps.trim() && !/^\d+$/.test(s.reps.trim())) {
        e.reps = "Número inteiro";
      }
      if (s.weight.trim() && !/^\d+(\.\d{0,2})?$/.test(s.weight.trim())) {
        e.weight = "Ex: 12.5";
      }
      return e;
    });
    setErrors(newErrors);
    return newErrors.every((e) => !e.reps && !e.weight);
  }

  function handleSave() {
    if (!validate()) return;
    const hasData = sets.some(
      (s) => s.reps.trim() || s.weight.trim() || s.notes.trim()
    );
    if (!hasData) {
      Alert.alert("Atenção", "Preenche pelo menos uma série antes de guardar.");
      return;
    }

    logExercise.mutate(
      {
        workout_day_exercise_id: exerciseId,
        client_id: clientId,
        session_date: sessionDate,
        sets: sets.map((s, i) => ({
          set_number: i + 1,
          reps_done: s.reps.trim() ? parseInt(s.reps) : null,
          weight_kg: s.weight.trim() ? parseFloat(s.weight) : null,
          notes: s.notes.trim() || null,
        })),
      },
      {
        onSuccess: () => onClose(),
        onError: (err: any) => {
          Alert.alert("Erro", err.message ?? "Não foi possível guardar.");
        },
      }
    );
  }

  const isEditing = !!preloadedSets;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <View className="flex-1 justify-end">
          <View className="bg-surface rounded-t-3xl border-t border-surface-border p-6 pb-10">
            {/* Header */}
            <View className="flex-row items-center justify-between mb-5">
              <View className="flex-1 pr-4">
                <Text className="text-text-muted text-xs uppercase tracking-wider mb-0.5">
                  {isEditing ? `Editar — ${formatDate(sessionDate)}` : "Registar progresso"}
                </Text>
                <Text className="text-text-primary font-bold text-lg capitalize" numberOfLines={2}>
                  {exerciseName}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} className="p-1">
                <X color="#606060" size={22} />
              </TouchableOpacity>
            </View>

            {/* Sets */}
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              <View className="gap-4 mb-4">
                {sets.map((s, i) => (
                  <View key={i}>
                    <Text className="text-text-secondary text-xs font-semibold mb-2">
                      Série {i + 1}
                    </Text>
                    <View className="flex-row gap-3 mb-2">
                      <View className="flex-1">
                        <Input
                          label="Reps"
                          value={s.reps}
                          onChangeText={(v) => updateSet(i, "reps", v)}
                          keyboardType="number-pad"
                          placeholder="—"
                          error={errors[i]?.reps}
                        />
                      </View>
                      <View className="flex-1">
                        <Input
                          label="Peso (kg)"
                          value={s.weight}
                          onChangeText={(v) => updateSet(i, "weight", v)}
                          keyboardType="decimal-pad"
                          placeholder="—"
                          error={errors[i]?.weight}
                        />
                      </View>
                    </View>
                    <Input
                      placeholder="Observações (opcional)"
                      value={s.notes}
                      onChangeText={(v) => updateSet(i, "notes", v)}
                    />
                  </View>
                ))}
              </View>
            </ScrollView>

            <Button onPress={handleSave} loading={logExercise.isPending} fullWidth>
              Guardar registo
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Exercise Card ────────────────────────────────────────────────────────────

interface ExerciseCardProps {
  ex: WorkoutDayExercise;
  idx: number;
  clientId: string;
  best1RM: number | null;
  trend1RM: OneRMTrend | null;
}

function ExerciseCard({ ex, idx, clientId, best1RM, trend1RM }: ExerciseCardProps) {
  const [editingSession, setEditingSession] = useState<{ date: string; logs: WorkoutExerciseLog[] } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const { data: logs } = useExerciseLogs(ex.id);

  const sessions = logs && logs.length > 0 ? groupBySession(logs) : [];
  const lastSession = sessions[0];

  const modalVisible = editingSession !== null;
  const modalSessionDate = editingSession ? editingSession.date : todayISO();
  const modalPreload = editingSession?.logs;

  function closeModal() {
    setEditingSession(null);
  }

  return (
    <>
      <Card elevated>
        <View className="flex-row items-start gap-3">
          {ex.exercise_gif_url ? (
            <Image
              source={ex.exercise_gif_url}
              style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: "#252525" }}
              contentFit="cover"
              autoplay
            />
          ) : (
            <View className="w-13 h-13 bg-primary/20 rounded-xl items-center justify-center">
              <Text className="text-primary font-bold text-sm">{idx + 1}</Text>
            </View>
          )}

          <View className="flex-1">
            <Text className="text-text-primary font-semibold capitalize" numberOfLines={2}>
              {idx + 1}. {ex.exercise_name}
            </Text>
            {ex.exercise_muscles && ex.exercise_muscles.length > 0 && (
              <Text className="text-text-muted text-xs mt-0.5">
                {ex.exercise_muscles.map(capitalise).join(", ")}
              </Text>
            )}

            {/* Prescribed stats */}
            <View className="flex-row gap-4 mt-2 flex-wrap">
              <View>
                <Text className="text-primary font-bold">{ex.sets}</Text>
                <Text className="text-text-muted text-xs">Séries</Text>
              </View>
              <View>
                <Text className="text-primary font-bold">{ex.reps ?? "—"}</Text>
                <Text className="text-text-muted text-xs">Reps</Text>
              </View>
              <View>
                <Text className="text-primary font-bold">{ex.rest_seconds}s</Text>
                <Text className="text-text-muted text-xs">Descanso</Text>
              </View>
              {best1RM !== null && (
                <View className="flex-row items-center gap-1.5 self-start">
                  <View className="bg-primary/15 rounded-lg px-2 py-0.5">
                    <Text className="text-primary font-bold text-xs">1RM ~{best1RM} kg</Text>
                  </View>
                  {trend1RM && <TrendBadge trend={trend1RM} />}
                </View>
              )}
            </View>

            {ex.notes && (
              <Text className="text-text-muted text-xs mt-2 italic">{ex.notes}</Text>
            )}

            {/* Last session summary */}
            {lastSession && (
              <View className="mt-3 bg-surface-border/50 rounded-xl p-2.5">
                <Text className="text-text-muted text-xs font-semibold mb-1.5">
                  Último registo — {formatDate(lastSession[0])}
                </Text>
                {lastSession[1].map((log) => (
                  <View key={log.id} className="flex-row items-center gap-2 mb-0.5 flex-wrap">
                    <Text className="text-text-muted text-xs w-12">Série {log.set_number}</Text>
                    {log.reps_done != null && (
                      <Text className="text-text-secondary text-xs">{log.reps_done} reps</Text>
                    )}
                    {log.weight_kg != null && (
                      <Text className="text-text-secondary text-xs">{log.weight_kg} kg</Text>
                    )}
                    {log.notes && (
                      <Text className="text-text-muted text-xs italic flex-1" numberOfLines={1}>
                        {log.notes}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Actions */}
        {sessions.length > 0 && (
          <View className="flex-row gap-2 mt-3">
            <TouchableOpacity
              onPress={() => setShowHistory((v) => !v)}
              className="flex-row items-center gap-1 bg-surface-border rounded-xl px-3 py-2"
            >
              <Text className="text-text-muted text-xs">
                {sessions.length} sessão{sessions.length !== 1 ? "ões" : ""}
              </Text>
              {showHistory ? (
                <ChevronUp color="#606060" size={14} />
              ) : (
                <ChevronDown color="#606060" size={14} />
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* History — grouped by session */}
        {showHistory && sessions.length > 0 && (
          <View className="mt-3 gap-2">
            {sessions.map(([date, sessionLogs]) => (
              <View key={date} className="bg-surface-border/30 rounded-xl p-2.5">
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-text-muted text-xs font-semibold">
                    {formatDate(date)}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setEditingSession({ date, logs: sessionLogs })}
                    className="p-1"
                  >
                    <Pencil color="#606060" size={13} />
                  </TouchableOpacity>
                </View>
                {sessionLogs.map((log) => (
                  <View key={log.id} className="flex-row items-center gap-2 mb-0.5 flex-wrap">
                    <Text className="text-text-muted text-xs w-12">Série {log.set_number}</Text>
                    {log.reps_done != null && (
                      <Text className="text-text-secondary text-xs">{log.reps_done} reps</Text>
                    )}
                    {log.weight_kg != null && (
                      <Text className="text-text-secondary text-xs">{log.weight_kg} kg</Text>
                    )}
                    {log.notes && (
                      <Text className="text-text-muted text-xs italic flex-1" numberOfLines={1}>
                        {log.notes}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}
      </Card>

      <ExerciseLogModal
        visible={modalVisible}
        exerciseId={ex.id}
        exerciseName={ex.exercise_name}
        totalSets={ex.sets}
        clientId={clientId}
        sessionDate={modalSessionDate}
        preloadedSets={modalPreload}
        onClose={closeModal}
      />
    </>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function WorkoutScreen() {
  const { profile } = useAuth();
  const { isDark } = useTheme();
  const qc = useQueryClient();
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [dayDurations, setDayDurations] = useState<Map<string, number>>(new Map());

  const today = todayISO();

  const { data: plan, isLoading } = useQuery({
    queryKey: ["active-plan", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_plans")
        .select("*")
        .eq("client_id", profile!.id)
        .eq("is_active", true)
        .lte("start_date", today)
        .or(`end_date.is.null,end_date.gte.${today}`)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as WorkoutPlan | null;
    },
    enabled: !!profile?.id,
  });

  const { data: days, isLoading: daysLoading } = useQuery({
    queryKey: ["plan-days", plan?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_days")
        .select("*, workout_day_exercises(*)")
        .eq("workout_plan_id", plan!.id)
        .order("day_number");
      if (error) throw error;
      return data as (WorkoutDay & { workout_day_exercises: WorkoutDayExercise[] })[];
    },
    enabled: !!plan?.id,
  });

  // ── Dias já treinados esta semana ───────────────────────────────────────────
  const weekStart = useMemo(() => {
    const d = new Date();
    const day = d.getDay(); // 0=Sun, 1=Mon, ...
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
    const monday = new Date(d);
    monday.setDate(diff);
    return monday.toISOString().split("T")[0];
  }, [today]);

  const allExerciseIdsForWeekCheck = (days ?? []).flatMap((d) =>
    (d.workout_day_exercises ?? []).map((e) => e.id)
  );

  const { data: weekLogs } = useQuery({
    queryKey: ["week-logs", plan?.id, weekStart],
    queryFn: async () => {
      if (!allExerciseIdsForWeekCheck.length) return [] as { workout_day_exercise_id: string; session_date: string }[];
      const { data, error } = await supabase
        .from("workout_exercise_logs")
        .select("workout_day_exercise_id, session_date")
        .in("workout_day_exercise_id", allExerciseIdsForWeekCheck)
        .eq("client_id", profile!.id)
        .gte("session_date", weekStart);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!plan?.id && !!profile?.id && allExerciseIdsForWeekCheck.length > 0,
  });

  // Set de dayIds que já foram treinados esta semana
  const completedDayIds = useMemo(() => {
    const set = new Set<string>();
    if (!weekLogs || !days) return set;
    for (const day of days) {
      const dayExIds = new Set((day.workout_day_exercises ?? []).map((e) => e.id));
      const hasLogs = weekLogs.some((l) => dayExIds.has(l.workout_day_exercise_id));
      if (hasLogs) set.add(day.id);
    }
    return set;
  }, [weekLogs, days]);

  // ── Carregar durações de treino do AsyncStorage (ao focar ecrã) ─────────
  useFocusEffect(
    useCallback(() => {
      if (!days || days.length === 0) return;
      const loadDurations = async () => {
        const map = new Map<string, number>();
        for (const day of days) {
          try {
            const raw = await AsyncStorage.getItem(`workout-duration:${day.id}`);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (parsed.seconds) map.set(day.id, parsed.seconds);
            }
          } catch { /* ignore */ }
        }
        setDayDurations(map);
      };
      loadDurations();
    }, [days])
  );

  // ── Rollback de um dia concluído ─────────────────────────────────────────
  const rollbackDay = useCallback(
    async (dayToRollback: WorkoutDay & { workout_day_exercises: WorkoutDayExercise[] }) => {
      const exIds = (dayToRollback.workout_day_exercises ?? []).map((e) => e.id);
      if (!exIds.length || !profile?.id || !weekLogs) return;

      // Find the session_date from weekLogs for this day's exercises
      const sessionDates = new Set(
        weekLogs
          .filter((l) => exIds.includes(l.workout_day_exercise_id))
          .map((l) => l.session_date)
      );

      // Delete logs for each session_date
      for (const sessionDate of sessionDates) {
        await supabase
          .from("workout_exercise_logs")
          .delete()
          .in("workout_day_exercise_id", exIds)
          .eq("client_id", profile.id)
          .eq("session_date", sessionDate);
      }

      // Clear duration from AsyncStorage
      await AsyncStorage.removeItem(`workout-duration:${dayToRollback.id}`);
      setDayDurations((prev) => {
        const next = new Map(prev);
        next.delete(dayToRollback.id);
        return next;
      });

      // Invalidate queries
      qc.invalidateQueries({ queryKey: ["week-logs"] });
      qc.invalidateQueries({ queryKey: ["exercise-logs"] });
      qc.invalidateQueries({ queryKey: ["plan-exercise-logs"] });
      qc.invalidateQueries({ queryKey: ["previous-session"] });
    },
    [profile?.id, weekLogs, qc]
  );

  // ── 1RM por exercício e média do plano ──────────────────────────────────────
  const allExerciseIds = (days ?? []).flatMap((d) =>
    (d.workout_day_exercises ?? []).map((e) => e.id)
  );
  const { data: planLogs } = usePlanExerciseLogs(allExerciseIds);

  /** Melhor 1RM e tendência por workout_day_exercise_id */
  const best1RMByExercise = new Map<string, number | null>();
  const trend1RMByExercise = new Map<string, OneRMTrend | null>();
  for (const id of allExerciseIds) {
    const exLogs = (planLogs ?? []).filter((l) => l.workout_day_exercise_id === id);
    best1RMByExercise.set(id, calcBest1RM(exLogs));
    const history = get1RMHistory(exLogs);
    trend1RMByExercise.set(id, get1RMTrend(history));
  }

  /** Média dos 1RMs e tendência do plano */
  const avg1RM = getPlanAvg1RM(allExerciseIds, planLogs ?? []);
  const planTrend = getPlanAvgTrend(allExerciseIds, planLogs ?? []);

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Text className="text-text-muted">A carregar...</Text>
      </SafeAreaView>
    );
  }

  if (!plan) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center px-8">
        <Dumbbell color="#606060" size={48} />
        <Text className="text-text-muted text-center mt-4 text-base">
          Ainda não tens um plano de treino ativo.{"\n"}Fala com o teu PT.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Plan header */}
      <View className="px-5 pt-6 pb-2">
        <Text className="text-text-secondary text-sm">Plano de treino</Text>
        <Text className="text-text-primary text-2xl font-bold">{plan.name}</Text>
        <View className="flex-row gap-4 mt-1 flex-wrap">
          <Text className="text-text-muted text-sm">{plan.days_per_week} dias/semana</Text>
          {plan.end_date && (
            <View className="flex-row items-center gap-1">
              <Calendar color="#606060" size={13} />
              <Text className="text-text-muted text-sm">até {formatDate(plan.end_date)}</Text>
            </View>
          )}
        </View>
        {avg1RM !== null && (
          <View className="mt-3 flex-row items-center gap-3 bg-primary/10 border border-primary/20 rounded-2xl px-4 py-2.5 self-start">
            <Dumbbell color="#FF5A00" size={15} />
            <View>
              <Text className="text-primary font-bold text-base">{avg1RM} kg</Text>
              <Text className="text-primary/70 text-xs">1RM médio do plano</Text>
            </View>
            {planTrend && <TrendBadge trend={planTrend} />}
          </View>
        )}
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-6 py-4 pb-8">
          {daysLoading && (
            <Text className="text-text-muted text-center py-8">A carregar dias...</Text>
          )}

          {days?.map((day, dayIdx) => {
            const exercises = (day.workout_day_exercises ?? [])
              .slice()
              .sort((a, b) => a.order_index - b.order_index);

            const muscleGroups = [
              ...new Set(exercises.flatMap((e) => e.exercise_muscles ?? [])),
            ];

            const isExpanded = expandedDays.has(day.id);
            const isDayDone = completedDayIds.has(day.id);
            // Sequential logic: day is unlocked if it's first, or previous day is done
            const isPreviousDone = dayIdx === 0 || completedDayIds.has(days![dayIdx - 1].id);
            const isLocked = !isDayDone && !isPreviousDone;
            const isNext = !isDayDone && isPreviousDone; // first available day
            const isLastDay = dayIdx === (days?.length ?? 0) - 1;

            const lineColor = isDark ? "#2E2E2E" : "#D0D0D0";

            return (
              <View key={day.id} style={{ flexDirection: "row" }}>
                {/* Timeline column */}
                <View style={{ width: 36, alignItems: "center" }}>
                  {/* Dot/indicator */}
                  {isDayDone ? (
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: "#22C55E",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Check color="#FFFFFF" size={14} />
                    </View>
                  ) : isNext ? (
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: "#FF5A00",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Play color="#FFFFFF" size={12} fill="#FFFFFF" />
                    </View>
                  ) : (
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: isDark ? "#252525" : "#E0E0E0",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Lock color={isDark ? "#606060" : "#999999"} size={12} />
                    </View>
                  )}
                  {/* Vertical line */}
                  {!isLastDay && (
                    <View
                      style={{
                        flex: 1,
                        width: 2,
                        backgroundColor: isDayDone ? "#22C55E" : lineColor,
                        marginVertical: 4,
                        minHeight: 20,
                      }}
                    />
                  )}
                </View>

                {/* Card column */}
                <View style={{ flex: 1, paddingBottom: isLastDay ? 0 : 16 }}>
                  <Card elevated>
                    <TouchableOpacity
                      onPress={() => {
                        if (isLocked) return;
                        setExpandedDays((prev) => {
                          const next = new Set(prev);
                          if (next.has(day.id)) next.delete(day.id);
                          else next.add(day.id);
                          return next;
                        });
                      }}
                      activeOpacity={isLocked ? 1 : 0.7}
                      style={{ opacity: isLocked ? 0.45 : 1 }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                        <Text
                          style={{
                            color: isDark ? "#FFFFFF" : "#111111",
                            fontSize: 17,
                            fontWeight: "700",
                          }}
                        >
                          {day.name ?? `Dia ${day.day_number}`}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Text style={{ color: "#606060", fontSize: 13 }}>
                            {exercises.length} exercício{exercises.length !== 1 ? "s" : ""}
                          </Text>
                          {!isLocked && (
                            isExpanded ? (
                              <ChevronUp color="#606060" size={16} />
                            ) : (
                              <ChevronDown color="#606060" size={16} />
                            )
                          )}
                        </View>
                      </View>
                      {muscleGroups.length > 0 && (
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                          {muscleGroups.map((m) => (
                            <View
                              key={m}
                              style={{
                                backgroundColor: isDark ? "#252525" : "#EDEDED",
                                borderRadius: 8,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                              }}
                            >
                              <Text style={{ color: isDark ? "#D0D0D0" : "#444444", fontSize: 11 }}>
                                {getMuscleLabel(m)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </TouchableOpacity>

                    {/* Action button */}
                    {exercises.length > 0 && !isLocked && (
                      isDayDone ? (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                            marginTop: 12,
                          }}
                        >
                          <View
                            style={{
                              flex: 1,
                              backgroundColor: "rgba(34,197,94,0.12)",
                              borderRadius: 12,
                              paddingVertical: 10,
                              paddingHorizontal: 12,
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                            }}
                          >
                            <Check color="#22C55E" size={14} />
                            <Text style={{ color: "#22C55E", fontWeight: "700", fontSize: 13 }}>
                              Concluído
                            </Text>
                            {dayDurations.has(day.id) && (
                              <>
                                <Text style={{ color: "#22C55E", fontSize: 11, opacity: 0.6 }}>•</Text>
                                <Clock color="#22C55E" size={12} />
                                <Text style={{ color: "#22C55E", fontSize: 12 }}>
                                  {formatDuration(dayDurations.get(day.id)!)}
                                </Text>
                              </>
                            )}
                          </View>
                          <TouchableOpacity
                            onPress={() => {
                              Alert.alert(
                                "Anular treino?",
                                "Os registos desta sessão serão apagados e poderás recomeçar o treino.",
                                [
                                  { text: "Cancelar", style: "cancel" },
                                  {
                                    text: "Anular",
                                    style: "destructive",
                                    onPress: () => rollbackDay(day),
                                  },
                                ]
                              );
                            }}
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: 12,
                              backgroundColor: isDark ? "#252525" : "#EDEDED",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <RotateCcw color={isDark ? "#A0A0A0" : "#666666"} size={16} />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          onPress={() =>
                            router.push({
                              pathname: "/active-workout",
                              params: {
                                dayId: day.id,
                                dayName: day.name ?? `Dia ${day.day_number}`,
                              },
                            } as any)
                          }
                          style={{
                            backgroundColor: "#FF5A00",
                            borderRadius: 12,
                            paddingVertical: 12,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            marginTop: 12,
                          }}
                        >
                          <Play color="#FFFFFF" size={14} fill="#FFFFFF" />
                          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 14 }}>
                            Começar treino!
                          </Text>
                        </TouchableOpacity>
                      )
                    )}
                  </Card>

                  {/* Exercise details (expandable) */}
                  {isExpanded && !isLocked && (
                    <View style={{ gap: 12, marginTop: 12 }}>
                      {exercises.length === 0 && (
                        <Card elevated>
                          <Text className="text-text-muted text-sm text-center py-2">
                            Sem exercícios para este dia.
                          </Text>
                        </Card>
                      )}

                      {exercises.map((ex, idx) => (
                        <ExerciseCard
                          key={ex.id}
                          ex={ex}
                          idx={idx}
                          clientId={profile!.id}
                          best1RM={best1RMByExercise.get(ex.id) ?? null}
                          trend1RM={trend1RMByExercise.get(ex.id) ?? null}
                        />
                      ))}
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

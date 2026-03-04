import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ArrowLeft, Trash2, Plus, Pencil, User, Calendar, ChevronDown, ChevronUp, Dumbbell, X } from "lucide-react-native";
import { useState, useEffect } from "react";
import type { WorkoutPlan, WorkoutDay, WorkoutDayExercise, WorkoutExerciseLog } from "@/types/database";
import type { ExerciseDBExercise } from "@/types/exercisedb";
import { capitalise } from "@/lib/exercisedb";
import { ExercisePicker } from "@/components/ExercisePicker";
import {
  usePlanExerciseLogs,
  calcBest1RM,
  get1RMHistory,
  get1RMTrend,
  getPlanAvg1RM,
  getPlanAvgTrend,
  type OneRMTrend,
} from "@/hooks/useExerciseLogs";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function confirmAction(title: string, message: string, onConfirm: () => void) {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n${message}`)) onConfirm();
  } else {
    Alert.alert(title, message, [
      { text: "Cancelar", style: "cancel" },
      { text: "Confirmar", style: "destructive", onPress: onConfirm },
    ]);
  }
}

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

// ─── Edit Exercise Modal ──────────────────────────────────────────────────────

interface EditModalProps {
  exercise: WorkoutDayExercise | null;
  onClose: () => void;
  onSave: (id: string, sets: number, reps: number, rest: number, notes: string) => void;
  isPending: boolean;
}

function EditExerciseModal({ exercise, onClose, onSave, isPending }: EditModalProps) {
  const [sets, setSets] = useState("");
  const [reps, setReps] = useState("");
  const [rest, setRest] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (exercise) {
      setSets(String(exercise.sets));
      setReps(String(exercise.reps ?? 10));
      setRest(String(exercise.rest_seconds));
      setNotes(exercise.notes ?? "");
    }
  }, [exercise]);

  return (
    <Modal
      visible={!!exercise}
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
            <View className="flex-row items-center justify-between mb-5">
              <View className="flex-1 pr-4">
                <Text className="text-text-muted text-xs uppercase tracking-wider mb-0.5">
                  Editar exercício
                </Text>
                <Text className="text-text-primary font-bold text-lg capitalize" numberOfLines={2}>
                  {exercise?.exercise_name}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} className="p-1">
                <X color="#606060" size={22} />
              </TouchableOpacity>
            </View>

            <View className="flex-row gap-3 mb-4">
              <View className="flex-1">
                <Input label="Séries" value={sets} onChangeText={setSets} keyboardType="number-pad" />
              </View>
              <View className="flex-1">
                <Input label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" />
              </View>
              <View className="flex-1">
                <Input label="Desc. (s)" value={rest} onChangeText={setRest} keyboardType="number-pad" />
              </View>
            </View>

            <View className="mb-5">
              <Input
                label="Observações"
                placeholder="Notas para o cliente..."
                value={notes}
                onChangeText={setNotes}
              />
            </View>

            <Button
              onPress={() => {
                if (!exercise) return;
                onSave(
                  exercise.id,
                  parseInt(sets) || 1,
                  parseInt(reps) || 0,
                  parseInt(rest) || 0,
                  notes
                );
              }}
              loading={isPending}
              fullWidth
            >
              Guardar
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function WorkoutDetailScreen() {
  // When accessed from the clients tab via /(pt)/clients/[id]/workout/[planId],
  // useLocalSearchParams returns { id: clientId, planId: workoutPlanId }.
  // We prefer planId over id so the correct workout plan is loaded.
  const { id: _idParam, planId } = useLocalSearchParams<{ id?: string; planId?: string }>();
  const id = planId ?? _idParam;
  const queryClient = useQueryClient();

  const [editingExercise, setEditingExercise] = useState<WorkoutDayExercise | null>(null);
  const [showPickerForDay, setShowPickerForDay] = useState<string | null>(null);
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());

  // ── Queries ──────────────────────────────────────────────────────────────

  const { data: plan } = useQuery({
    queryKey: ["workout-plan", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_plans")
        .select("*, client:profiles!client_id(full_name, email)")
        .eq("id", id!)
        .single();
      if (error) throw error;
      return data as WorkoutPlan & { client: { full_name: string | null; email: string } | null };
    },
    enabled: !!id,
  });

  const { data: days, isLoading: daysLoading } = useQuery({
    queryKey: ["plan-days", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_days")
        .select("*, workout_day_exercises(*)")
        .eq("workout_plan_id", id!)
        .order("day_number");
      if (error) throw error;
      return data as (WorkoutDay & { workout_day_exercises: WorkoutDayExercise[] })[];
    },
    enabled: !!id,
  });

  // Collect all exercise IDs for bulk log fetch
  const allExerciseIds = (days ?? []).flatMap((d) =>
    (d.workout_day_exercises ?? []).map((e) => e.id)
  );
  const { data: allLogs } = usePlanExerciseLogs(allExerciseIds);

  // Group logs by exercise ID
  const logsByExercise: Record<string, typeof allLogs> = {};
  (allLogs ?? []).forEach((log) => {
    if (!logsByExercise[log.workout_day_exercise_id]) {
      logsByExercise[log.workout_day_exercise_id] = [];
    }
    logsByExercise[log.workout_day_exercise_id]!.push(log);
  });

  // ── 1RM analytics ──────────────────────────────────────────────────────────
  const best1RMByExercise = new Map<string, number | null>();
  const trend1RMByExercise = new Map<string, OneRMTrend | null>();
  for (const id of allExerciseIds) {
    const exLogs = (allLogs ?? []).filter((l) => l.workout_day_exercise_id === id);
    best1RMByExercise.set(id, calcBest1RM(exLogs));
    trend1RMByExercise.set(id, get1RMTrend(get1RMHistory(exLogs)));
  }
  const planAvg1RM = getPlanAvg1RM(allExerciseIds, allLogs ?? []);
  const planTrend = getPlanAvgTrend(allExerciseIds, allLogs ?? []);

  function toggleLogs(exId: string) {
    setExpandedLogs((prev) => {
      const next = new Set(prev);
      if (next.has(exId)) next.delete(exId);
      else next.add(exId);
      return next;
    });
  }

  // ── Mutations ─────────────────────────────────────────────────────────────

  const deletePlan = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("workout_plans").delete().eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workout-plans"] });
      router.back();
    },
    onError: (err: any) => Alert.alert("Erro", err.message ?? "Não foi possível eliminar."),
  });

  const addExercises = useMutation({
    mutationFn: async ({ dayId, exercises }: { dayId: string; exercises: ExerciseDBExercise[] }) => {
      const currentDay = days?.find((d) => d.id === dayId);
      const startIndex = currentDay?.workout_day_exercises?.length ?? 0;
      const { error } = await supabase.from("workout_day_exercises").insert(
        exercises.map((ex, i) => ({
          workout_day_id: dayId,
          exercisedb_id: ex.exerciseId,
          exercise_name: ex.name,
          exercise_gif_url: ex.gifUrl,
          exercise_muscles: ex.targetMuscles,
          sets: 3,
          reps: 10,
          rest_seconds: 60,
          order_index: startIndex + i,
        }))
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plan-days", id] });
    },
    onError: (err: any) => Alert.alert("Erro", err.message ?? "Não foi possível adicionar."),
  });

  const updateExercise = useMutation({
    mutationFn: async ({
      exerciseId,
      sets,
      reps,
      rest_seconds,
      notes,
    }: {
      exerciseId: string;
      sets: number;
      reps: number;
      rest_seconds: number;
      notes: string;
    }) => {
      const { error } = await supabase
        .from("workout_day_exercises")
        .update({ sets, reps, rest_seconds, notes: notes || null })
        .eq("id", exerciseId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plan-days", id] });
      setEditingExercise(null);
    },
    onError: (err: any) => Alert.alert("Erro", err.message ?? "Não foi possível guardar."),
  });

  const deleteExercise = useMutation({
    mutationFn: async (exerciseId: string) => {
      const { error } = await supabase
        .from("workout_day_exercises")
        .delete()
        .eq("id", exerciseId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["plan-days", id] }),
    onError: (err: any) => Alert.alert("Erro", err.message ?? "Não foi possível remover."),
  });

  // ── Exercise picker ───────────────────────────────────────────────────────

  if (showPickerForDay) {
    const currentDay = days?.find((d) => d.id === showPickerForDay);
    const alreadyIds = new Set(currentDay?.workout_day_exercises?.map((e) => e.exercisedb_id) ?? []);
    return (
      <ExercisePicker
        alreadyIds={alreadyIds}
        onConfirm={(exs) => {
          setShowPickerForDay(null);
          addExercises.mutate({ dayId: showPickerForDay, exercises: exs });
        }}
        onClose={() => setShowPickerForDay(null)}
      />
    );
  }

  // ── Main view ─────────────────────────────────────────────────────────────

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-2 flex-row items-center justify-between">
        <View className="flex-row items-center gap-3 flex-1">
          <TouchableOpacity onPress={() => router.back()} className="p-1">
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-text-primary text-xl font-bold" numberOfLines={1}>
              {plan?.name ?? "Plano"}
            </Text>
            <Text className="text-text-muted text-xs">
              {plan?.days_per_week ?? "—"} dias/semana
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() =>
            confirmAction(
              "Eliminar plano",
              `Tens a certeza que queres eliminar "${plan?.name}"?`,
              () => deletePlan.mutate()
            )
          }
          className="p-2"
        >
          <Trash2 color="#EF4444" size={20} />
        </TouchableOpacity>
      </View>

      {/* Plan meta */}
      {(plan?.client || plan?.end_date) && (
        <View className="px-5 pb-2 flex-row gap-4 flex-wrap">
          {plan.client && (
            <View className="flex-row items-center gap-1.5">
              <User color="#A0A0A0" size={13} />
              <Text className="text-text-muted text-xs">
                {(plan.client as any)?.full_name ?? (plan.client as any)?.email}
              </Text>
            </View>
          )}
          {plan.end_date && (
            <View className="flex-row items-center gap-1.5">
              <Calendar color="#A0A0A0" size={13} />
              <Text className="text-text-muted text-xs">{formatDate(plan.end_date)}</Text>
            </View>
          )}
        </View>
      )}
      {planAvg1RM !== null && (
        <View className="mx-5 mb-3 flex-row items-center gap-3 bg-primary/10 border border-primary/20 rounded-2xl px-4 py-2.5 self-start">
          <Dumbbell color="#FF5A00" size={14} />
          <View>
            <Text className="text-primary font-bold text-sm">{planAvg1RM} kg</Text>
            <Text className="text-primary/70 text-xs">1RM médio do plano</Text>
          </View>
          {planTrend && <TrendBadge trend={planTrend} />}
        </View>
      )}

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-6 py-2 pb-10">
          {daysLoading && (
            <Text className="text-text-muted text-center py-8">A carregar...</Text>
          )}

          {days?.map((day) => {
            const exercises = day.workout_day_exercises ?? [];
            return (
              <View key={day.id}>
                {/* Day header */}
                <View className="flex-row items-center justify-between mb-3">
                  <Text className="text-text-secondary text-sm font-semibold uppercase tracking-wider">
                    Dia {day.day_number} — {exercises.length} exercício{exercises.length !== 1 ? "s" : ""}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowPickerForDay(day.id)}
                    className="flex-row items-center gap-1.5 bg-primary/20 px-3 py-1.5 rounded-xl"
                  >
                    <Plus color="#FF5A00" size={15} />
                    <Text className="text-primary font-semibold text-sm">Adicionar</Text>
                  </TouchableOpacity>
                </View>

                {/* Exercises */}
                <View className="gap-3">
                  {exercises.length === 0 && (
                    <TouchableOpacity
                      onPress={() => setShowPickerForDay(day.id)}
                      className="border-2 border-dashed border-surface-border rounded-2xl p-6 items-center"
                    >
                      <Plus color="#606060" size={22} />
                      <Text className="text-text-muted text-sm mt-2 text-center">
                        Sem exercícios. Toca para adicionar.
                      </Text>
                    </TouchableOpacity>
                  )}

                  {exercises
                    .slice()
                    .sort((a, b) => a.order_index - b.order_index)
                    .map((ex, idx) => (
                      <Card key={ex.id} elevated>
                        <View className="flex-row items-start gap-3">
                          {ex.exercise_gif_url ? (
                            <Image
                              source={ex.exercise_gif_url}
                              style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: "#252525" }}
                              contentFit="cover"
                              autoplay
                            />
                          ) : (
                            <View className="w-13 h-13 bg-surface-elevated rounded-xl items-center justify-center">
                              <Text className="text-primary font-bold text-xs">{idx + 1}</Text>
                            </View>
                          )}

                          <View className="flex-1">
                            <Text
                              className="text-text-primary font-semibold capitalize"
                              numberOfLines={2}
                            >
                              {idx + 1}. {ex.exercise_name}
                            </Text>
                            {ex.exercise_muscles && ex.exercise_muscles.length > 0 && (
                              <Text className="text-text-muted text-xs mt-0.5">
                                {ex.exercise_muscles.map(capitalise).join(", ")}
                              </Text>
                            )}
                            <View className="flex-row gap-4 mt-2 flex-wrap">
                              <View>
                                <Text className="text-primary font-bold text-sm">{ex.sets}</Text>
                                <Text className="text-text-muted text-xs">Séries</Text>
                              </View>
                              <View>
                                <Text className="text-primary font-bold text-sm">{ex.reps ?? "—"}</Text>
                                <Text className="text-text-muted text-xs">Reps</Text>
                              </View>
                              <View>
                                <Text className="text-primary font-bold text-sm">{ex.rest_seconds}s</Text>
                                <Text className="text-text-muted text-xs">Descanso</Text>
                              </View>
                              {best1RMByExercise.get(ex.id) !== null && best1RMByExercise.get(ex.id) !== undefined && (
                                <View className="flex-row items-center gap-1.5 self-start">
                                  <View className="bg-primary/15 rounded-lg px-2 py-0.5">
                                    <Text className="text-primary font-bold text-xs">1RM ~{best1RMByExercise.get(ex.id)} kg</Text>
                                  </View>
                                  {trend1RMByExercise.get(ex.id) && (
                                    <TrendBadge trend={trend1RMByExercise.get(ex.id)!} />
                                  )}
                                </View>
                              )}
                            </View>
                            {ex.notes && (
                              <Text className="text-text-muted text-xs mt-2 italic">
                                {ex.notes}
                              </Text>
                            )}

                            {/* Client progress logs (read-only) */}
                            {(() => {
                              const exLogs = logsByExercise[ex.id] ?? [];
                              const sessions = groupBySession(exLogs);
                              const lastSession = sessions[0];
                              const isExpanded = expandedLogs.has(ex.id);
                              return (
                                <>
                                  {lastSession && (
                                    <View className="mt-3 bg-surface-border/50 rounded-xl p-2.5">
                                      <Text className="text-text-muted text-xs font-semibold mb-1.5">
                                        Último registo — {formatDate(lastSession[0])}
                                      </Text>
                                      {lastSession[1].map((log) => (
                                        <View key={log.id} className="flex-row items-center gap-2 mb-0.5">
                                          <Text className="text-text-muted text-xs w-12">Série {log.set_number}</Text>
                                          {log.reps_done != null && (
                                            <Text className="text-text-secondary text-xs">{log.reps_done} reps</Text>
                                          )}
                                          {log.weight_kg != null && (
                                            <Text className="text-text-secondary text-xs">{log.weight_kg} kg</Text>
                                          )}
                                        </View>
                                      ))}
                                    </View>
                                  )}

                                  {sessions.length > 0 && (
                                    <TouchableOpacity
                                      onPress={() => toggleLogs(ex.id)}
                                      className="flex-row items-center gap-1 mt-2"
                                    >
                                      <Text className="text-text-muted text-xs">
                                        {sessions.length} sessão{sessions.length !== 1 ? "ões" : ""}
                                      </Text>
                                      {isExpanded ? (
                                        <ChevronUp color="#606060" size={13} />
                                      ) : (
                                        <ChevronDown color="#606060" size={13} />
                                      )}
                                    </TouchableOpacity>
                                  )}

                                  {isExpanded && sessions.length > 0 && (
                                    <View className="mt-2 gap-1.5">
                                      {sessions.map(([date, sessionLogs]) => (
                                        <View key={date} className="bg-surface-border/30 rounded-xl p-2">
                                          <Text className="text-text-muted text-xs font-semibold mb-1">
                                            {formatDate(date)}
                                          </Text>
                                          {sessionLogs.map((log) => (
                                            <View key={log.id} className="flex-row items-center gap-2 mb-0.5">
                                              <Text className="text-text-muted text-xs w-12">Série {log.set_number}</Text>
                                              {log.reps_done != null && (
                                                <Text className="text-text-secondary text-xs">{log.reps_done} reps</Text>
                                              )}
                                              {log.weight_kg != null && (
                                                <Text className="text-text-secondary text-xs">{log.weight_kg} kg</Text>
                                              )}
                                              {log.notes && (
                                                <Text className="text-text-muted text-xs flex-1" numberOfLines={1}>
                                                  "{log.notes}"
                                                </Text>
                                              )}
                                            </View>
                                          ))}
                                        </View>
                                      ))}
                                    </View>
                                  )}
                                </>
                              );
                            })()}
                          </View>

                          <View className="gap-2">
                            <TouchableOpacity
                              onPress={() => setEditingExercise(ex)}
                              className="p-1.5"
                            >
                              <Pencil color="#606060" size={16} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() =>
                                confirmAction(
                                  "Remover exercício",
                                  `Remover "${ex.exercise_name}" do plano?`,
                                  () => deleteExercise.mutate(ex.id)
                                )
                              }
                              className="p-1.5"
                            >
                              <Trash2 color="#EF4444" size={16} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </Card>
                    ))}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <EditExerciseModal
        exercise={editingExercise}
        onClose={() => setEditingExercise(null)}
        onSave={(eid, sets, reps, rest, notes) =>
          updateExercise.mutate({ exerciseId: eid, sets, reps, rest_seconds: rest, notes })
        }
        isPending={updateExercise.isPending}
      />
    </SafeAreaView>
  );
}

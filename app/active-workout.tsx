import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router, useNavigation } from "expo-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { Animated } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useKeepAwake } from "expo-keep-awake";
import Svg, { Circle } from "react-native-svg";
import { X, Check, Plus, Copy, Trophy, Clock, Dumbbell, Flame, TrendingUp } from "lucide-react-native";

import { useQueryClient } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/context/ThemeContext";
import { usePreviousSession } from "@/hooks/usePreviousSession";
import { usePlanExerciseLogs } from "@/hooks/useExerciseLogs";
import { useActiveWorkout, type WorkoutSummary } from "@/hooks/useActiveWorkout";
import { formatTimer } from "@/hooks/useWorkoutTimer";
import type { WorkoutDay, WorkoutDayExercise } from "@/types/database";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function ActiveWorkoutScreen() {
  const { dayId, dayName } = useLocalSearchParams<{ dayId: string; dayName: string }>();
  const { profile } = useAuth();
  const { isDark } = useTheme();
  const navigation = useNavigation();
  const qc = useQueryClient();
  useKeepAwake();

  const scrollRef = useRef<ScrollView>(null);

  // ── Fetch day + exercises ────────────────────────────────────────────────
  const { data: day, isLoading } = useQuery({
    queryKey: ["workout-day-detail", dayId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_days")
        .select("*, workout_day_exercises(*)")
        .eq("id", dayId!)
        .single();
      if (error) throw error;
      return data as WorkoutDay & { workout_day_exercises: WorkoutDayExercise[] };
    },
    enabled: !!dayId,
  });

  const exercises = (day?.workout_day_exercises ?? [])
    .slice()
    .sort((a, b) => a.order_index - b.order_index);

  const exerciseIds = exercises.map((e) => e.id);

  // ── Previous session logs ────────────────────────────────────────────────
  const { data: previousLogs } = usePreviousSession(exerciseIds, profile?.id);

  // ── Historical logs (for PR detection) ───────────────────────────────────
  const { data: historicalLogs } = usePlanExerciseLogs(exerciseIds);

  // ── Countdown state (circular ring) ─────────────────────────────────────
  const [countdown, setCountdown] = useState<number | null>(3); // 3, 2, 1, 0 (go!), null (done)
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const ringAnim = useRef(new Animated.Value(1)).current; // 1 = full ring, 0 = empty

  const RING_SIZE = 200;
  const RING_STROKE = 8;
  const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  useEffect(() => {
    if (countdown === null) return;

    // Pulse the number
    scaleAnim.setValue(0.5);
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      tension: 80,
      useNativeDriver: true,
    }).start();

    // Animate ring from full → empty over 1s
    ringAnim.setValue(1);
    Animated.timing(ringAnim, {
      toValue: 0,
      duration: 1000,
      useNativeDriver: false,
    }).start();

    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => setCountdown(null), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  // Animated stroke-dashoffset for the ring
  const animatedStrokeDashoffset = ringAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [RING_CIRCUMFERENCE, 0],
  });

  // ── Active workout state ─────────────────────────────────────────────────
  const workout = useActiveWorkout(
    exercises,
    previousLogs ?? [],
    historicalLogs ?? [],
    profile?.id ?? ""
  );

  // ── Protect back-swipe ───────────────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = navigation.addListener("beforeRemove" as any, (e: any) => {
      if (!workout.hasUnsavedData || workout.showSummary) return;
      e.preventDefault();
      Alert.alert(
        "Sair do treino?",
        "O progresso não guardado será perdido.",
        [
          { text: "Ficar", style: "cancel" },
          { text: "Sair", style: "destructive", onPress: () => navigation.dispatch(e.data.action) },
        ]
      );
    });
    return unsubscribe;
  }, [navigation, workout.hasUnsavedData, workout.showSummary]);

  // ── Countdown overlay (circular ring) ───────────────────────────────────
  if (countdown !== null) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: isDark ? "#0F0F0F" : "#F5F5F5",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View style={{ width: RING_SIZE, height: RING_SIZE, alignItems: "center", justifyContent: "center" }}>
          {/* SVG Ring */}
          <Svg width={RING_SIZE} height={RING_SIZE} style={{ position: "absolute" }}>
            {/* Track (background ring) */}
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={isDark ? "#252525" : "#E0E0E0"}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            {/* Animated progress ring */}
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke="#FF5A00"
              strokeWidth={RING_STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${RING_CIRCUMFERENCE}`}
              strokeDashoffset={animatedStrokeDashoffset}
              rotation="-90"
              origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
            />
          </Svg>
          {/* Centered number */}
          <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            {countdown > 0 ? (
              <Text
                style={{
                  color: "#FF5A00",
                  fontSize: 72,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                {countdown}
              </Text>
            ) : (
              <Text
                style={{
                  color: "#FF5A00",
                  fontSize: 28,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                Let's go!
              </Text>
            )}
          </Animated.View>
        </View>
        <Text
          style={{
            color: isDark ? "#606060" : "#888888",
            fontSize: 16,
            marginTop: 24,
          }}
        >
          {dayName ?? "Prepara-te..."}
        </Text>
      </View>
    );
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (isLoading || !day) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator color="#FF5A00" size="large" />
        <Text className="text-text-muted mt-3">A carregar treino...</Text>
      </SafeAreaView>
    );
  }

  const iconColor = isDark ? "#FFFFFF" : "#111111";

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <View className="px-5 pt-3 pb-2 flex-row items-center gap-3">
        <TouchableOpacity
          onPress={() => {
            if (workout.hasUnsavedData) {
              Alert.alert("Sair do treino?", "O progresso não guardado será perdido.", [
                { text: "Ficar", style: "cancel" },
                { text: "Sair", style: "destructive", onPress: () => router.back() },
              ]);
            } else {
              router.back();
            }
          }}
          className="p-1"
        >
          <X color={iconColor} size={22} />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-text-primary font-bold text-lg" numberOfLines={1}>
            {dayName ?? day.name ?? `Dia ${day.day_number}`}
          </Text>
        </View>
        <View className="bg-surface-elevated rounded-xl px-3 py-1.5">
          <Text className="text-primary font-bold text-base">
            {formatTimer(workout.elapsed)}
          </Text>
        </View>
      </View>

      {/* ── Progress bars ───────────────────────────────────────────────── */}
      <View className="px-5 py-2">
        <View className="flex-row gap-1.5">
          {exercises.map((ex) => {
            const completed = workout.completedSetsMap.get(ex.id) ?? 0;
            const total = Math.max(ex.sets, 1);
            const pct = Math.min((completed / total) * 100, 100);
            return (
              <View
                key={ex.id}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: isDark ? "#252525" : "#E0E0E0",
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    width: `${pct}%` as any,
                    height: "100%",
                    backgroundColor: "#FF5A00",
                    borderRadius: 3,
                  }}
                />
              </View>
            );
          })}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* ── Exercise list ────────────────────────────────────────────── */}
        <View className="px-5 gap-1.5 mb-4">
          {exercises.map((ex, idx) => {
            const isSelected = idx === workout.selectedIndex;
            const completed = workout.completedSetsMap.get(ex.id) ?? 0;
            const total = (workout.currentExercise?.id === ex.id ? workout.currentSets : []).length || ex.sets;
            const allDone = completed >= total && total > 0;

            return (
              <TouchableOpacity
                key={ex.id}
                onPress={() => workout.selectExercise(idx)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: isSelected
                    ? isDark ? "#2A1A0A" : "#FFF3EB"
                    : "transparent",
                  borderWidth: isSelected ? 1.5 : 0,
                  borderColor: isSelected ? "#FF5A00" : "transparent",
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: allDone ? "#FF5A00" : isDark ? "#252525" : "#E0E0E0",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {allDone ? (
                    <Check color="#FFFFFF" size={14} />
                  ) : (
                    <Text
                      style={{
                        color: isSelected ? "#FF5A00" : isDark ? "#A0A0A0" : "#555555",
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <Text
                  style={{
                    flex: 1,
                    color: isDark ? "#FFFFFF" : "#111111",
                    fontWeight: isSelected ? "700" : "500",
                    textTransform: "capitalize",
                    fontSize: 14,
                  }}
                  numberOfLines={1}
                >
                  {ex.exercise_name}
                </Text>
                {completed > 0 && !allDone && (
                  <Text style={{ color: "#606060", fontSize: 11 }}>
                    {completed}/{total}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Exercise detail (GIF + notes) ────────────────────────────── */}
        {workout.currentExercise && (
          <View className="px-5 mb-4">
            <View
              style={{
                flexDirection: "row",
                gap: 12,
                backgroundColor: isDark ? "#1A1A1A" : "#F5F5F5",
                borderRadius: 16,
                padding: 12,
              }}
            >
              {workout.currentExercise.exercise_gif_url ? (
                <Image
                  source={workout.currentExercise.exercise_gif_url}
                  style={{ width: 80, height: 80, borderRadius: 12, backgroundColor: "#252525" }}
                  contentFit="cover"
                  autoplay
                />
              ) : (
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 12,
                    backgroundColor: isDark ? "#252525" : "#E0E0E0",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Dumbbell color="#606060" size={28} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: isDark ? "#FFFFFF" : "#111111",
                    fontWeight: "700",
                    fontSize: 15,
                    textTransform: "capitalize",
                    marginBottom: 4,
                  }}
                >
                  {workout.currentExercise.exercise_name}
                </Text>
                <Text style={{ color: "#A0A0A0", fontSize: 12, fontStyle: workout.currentExercise.notes ? "italic" : "normal" }}>
                  {workout.currentExercise.notes
                    ? workout.currentExercise.notes
                    : "Sem indicações específicas do treinador."}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ── Rest timer ───────────────────────────────────────────────── */}
        {workout.isResting && (
          <View className="px-5 mb-3">
            <TouchableOpacity
              onPress={workout.cancelRest}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                backgroundColor: isDark ? "#2A1A0A" : "#FFF3EB",
                borderRadius: 12,
                paddingVertical: 10,
              }}
            >
              <Clock color="#FF5A00" size={18} />
              <Text style={{ color: "#FF5A00", fontWeight: "700", fontSize: 18 }}>
                {formatTimer(workout.restRemaining)}
              </Text>
              <Text style={{ color: "#FF5A00", fontSize: 12 }}>Descanso</Text>
              <Text style={{ color: "#888888", fontSize: 11, marginLeft: 8 }}>
                Toca para saltar
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Set grid ─────────────────────────────────────────────────── */}
        {workout.currentExercise && (
          <View className="px-5">
            {/* Grid header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 4,
                paddingBottom: 8,
                gap: 6,
              }}
            >
              <Text style={{ width: 32, color: "#606060", fontSize: 11, fontWeight: "600" }}>
                Série
              </Text>
              <Text style={{ width: 72, color: "#606060", fontSize: 11, fontWeight: "600" }}>
                Anterior
              </Text>
              <Text style={{ flex: 1, color: "#606060", fontSize: 11, fontWeight: "600", textAlign: "center" }}>
                Reps
              </Text>
              <Text style={{ flex: 1, color: "#606060", fontSize: 11, fontWeight: "600", textAlign: "center" }}>
                kg
              </Text>
              <View style={{ width: 40, alignItems: "center" }}>
                <Text style={{ color: "#606060", fontSize: 11, fontWeight: "600" }}>
                  Done
                </Text>
              </View>
            </View>

            {/* Set rows */}
            {workout.currentSets.map((set, idx) => (
              <View
                key={idx}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 4,
                  paddingVertical: 6,
                  gap: 6,
                  backgroundColor: set.isDone
                    ? isDark ? "#1A2A14" : "#F0FFF0"
                    : "transparent",
                  borderRadius: 10,
                  marginBottom: 4,
                }}
              >
                {/* Set number */}
                <Text
                  style={{
                    width: 32,
                    color: set.isDone ? "#22C55E" : isDark ? "#FFFFFF" : "#111111",
                    fontWeight: "700",
                    fontSize: 14,
                  }}
                >
                  {set.setNumber}
                </Text>

                {/* Previous */}
                <TouchableOpacity
                  onPress={() => workout.copyPrevious(idx)}
                  style={{ width: 72, flexDirection: "row", alignItems: "center", gap: 2 }}
                  disabled={set.previousReps == null && set.previousWeight == null}
                >
                  <Text style={{ color: "#606060", fontSize: 12 }}>
                    {set.previousReps != null && set.previousWeight != null
                      ? `${set.previousReps}×${set.previousWeight}`
                      : "—"}
                  </Text>
                  {(set.previousReps != null || set.previousWeight != null) && (
                    <Copy color="#606060" size={10} />
                  )}
                </TouchableOpacity>

                {/* Reps input */}
                <View style={{ flex: 1 }}>
                  <TextInput
                    value={set.reps}
                    onChangeText={(v) => {
                      const clean = v.replace(/[^0-9]/g, "");
                      workout.updateSet(idx, "reps", clean);
                    }}
                    keyboardType="number-pad"
                    placeholder="—"
                    placeholderTextColor="#606060"
                    editable={!set.isDone}
                    style={{
                      backgroundColor: isDark ? "#252525" : "#EBEBEB",
                      borderRadius: 8,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      textAlign: "center",
                      color: isDark ? "#FFFFFF" : "#111111",
                      fontWeight: "600",
                      fontSize: 14,
                    }}
                  />
                </View>

                {/* × separator */}
                <Text style={{ color: "#606060", fontSize: 12 }}>×</Text>

                {/* Weight input */}
                <View style={{ flex: 1 }}>
                  <TextInput
                    value={set.weight}
                    onChangeText={(v) => {
                      const clean = v.replace(/[^0-9.]/g, "");
                      // Allow only one decimal point
                      const parts = clean.split(".");
                      const sanitized = parts.length > 2
                        ? parts[0] + "." + parts.slice(1).join("")
                        : clean;
                      workout.updateSet(idx, "weight", sanitized);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="—"
                    placeholderTextColor="#606060"
                    editable={!set.isDone}
                    style={{
                      backgroundColor: isDark ? "#252525" : "#EBEBEB",
                      borderRadius: 8,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      textAlign: "center",
                      color: isDark ? "#FFFFFF" : "#111111",
                      fontWeight: "600",
                      fontSize: 14,
                    }}
                  />
                </View>

                {/* Done checkbox */}
                <TouchableOpacity
                  onPress={() => workout.toggleSetDone(idx)}
                  style={{
                    width: 40,
                    height: 36,
                    borderRadius: 8,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: set.isDone
                      ? "#FF5A00"
                      : isDark ? "#252525" : "#EBEBEB",
                    borderWidth: set.isDone ? 0 : 1.5,
                    borderColor: isDark ? "#2E2E2E" : "#D0D0D0",
                  }}
                >
                  {set.isDone && <Check color="#FFFFFF" size={16} />}
                </TouchableOpacity>
              </View>
            ))}

          </View>
        )}
      </ScrollView>

      {/* ── Finish button ──────────────────────────────────────────────── */}
      <View className="px-5 pb-4 pt-2">
        <TouchableOpacity
          onPress={() => {
            Alert.alert(
              "Terminar treino?",
              "Todos os sets marcados como feitos serão guardados.",
              [
                { text: "Continuar", style: "cancel" },
                { text: "Terminar", onPress: workout.finishWorkout },
              ]
            );
          }}
          disabled={workout.isSaving}
          style={{
            backgroundColor: isDark ? "#252525" : "#E0E0E0",
            borderRadius: 14,
            paddingVertical: 14,
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: isDark ? "#FFFFFF" : "#111111",
              fontWeight: "700",
              fontSize: 15,
            }}
          >
            {workout.isSaving ? "A guardar..." : "Terminar Treino"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Summary Modal ──────────────────────────────────────────────── */}
      <SummaryModal
        visible={workout.showSummary}
        summary={workout.summary}
        isDark={isDark}
        onClose={async () => {
          // Save workout duration for the day card
          if (workout.summary && dayId) {
            const key = `workout-duration:${dayId}`;
            await AsyncStorage.setItem(key, JSON.stringify({
              seconds: workout.summary.totalDurationSeconds,
              date: new Date().toISOString().split("T")[0],
            }));
          }
          qc.invalidateQueries({ queryKey: ["week-logs"] });
          qc.invalidateQueries({ queryKey: ["previous-session"] });
          qc.invalidateQueries({ queryKey: ["plan-exercise-logs"] });
          qc.invalidateQueries({ queryKey: ["exercise-logs"] });
          router.back();
        }}
      />
    </SafeAreaView>
  );
}

// ─── Summary Modal ───────────────────────────────────────────────────────────

function SummaryModal({
  visible,
  summary,
  isDark,
  onClose,
}: {
  visible: boolean;
  summary: WorkoutSummary | null;
  isDark: boolean;
  onClose: () => void;
}) {
  if (!summary) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.7)",
          justifyContent: "center",
          paddingHorizontal: 24,
        }}
      >
        <View
          style={{
            backgroundColor: isDark ? "#1A1A1A" : "#FFFFFF",
            borderRadius: 24,
            padding: 24,
          }}
        >
          {/* Title */}
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: "#FF5A0020",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}
            >
              <Trophy color="#FF5A00" size={28} />
            </View>
            <Text
              style={{
                color: isDark ? "#FFFFFF" : "#111111",
                fontWeight: "800",
                fontSize: 22,
              }}
            >
              Treino concluído!
            </Text>
          </View>

          {/* Stats grid */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
            <StatCard
              icon={<Clock color="#FF5A00" size={18} />}
              label="Duração"
              value={formatTimer(summary.totalDurationSeconds)}
              isDark={isDark}
            />
            <StatCard
              icon={<Dumbbell color="#FF5A00" size={18} />}
              label="Exercícios"
              value={`${summary.exercisesCompleted}/${summary.exercisesTotal}`}
              isDark={isDark}
            />
            <StatCard
              icon={<Flame color="#FF5A00" size={18} />}
              label="Volume total"
              value={`${summary.totalVolume} kg`}
              isDark={isDark}
            />
            <StatCard
              icon={<Check color="#FF5A00" size={18} />}
              label="Séries"
              value={String(summary.totalSets)}
              isDark={isDark}
            />
          </View>

          {/* Volume delta */}
          {summary.volumeDelta !== null && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: isDark ? "#252525" : "#F5F5F5",
                borderRadius: 12,
                padding: 12,
                marginBottom: 12,
              }}
            >
              <TrendingUp
                color={summary.volumeDelta >= 0 ? "#22C55E" : "#EF4444"}
                size={16}
              />
              <Text
                style={{
                  color: summary.volumeDelta >= 0 ? "#22C55E" : "#EF4444",
                  fontWeight: "700",
                  fontSize: 14,
                }}
              >
                {summary.volumeDelta >= 0 ? "+" : ""}
                {summary.volumeDelta}% volume
              </Text>
              <Text style={{ color: "#888888", fontSize: 12 }}>vs última sessão</Text>
            </View>
          )}

          {/* PRs */}
          {summary.prsBeaten.length > 0 && (
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  color: "#FF5A00",
                  fontWeight: "700",
                  fontSize: 13,
                  marginBottom: 8,
                }}
              >
                🏆 Novos recordes pessoais!
              </Text>
              {summary.prsBeaten.map((pr, i) => (
                <View
                  key={i}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    marginBottom: 4,
                  }}
                >
                  <Text
                    style={{
                      color: isDark ? "#FFFFFF" : "#111111",
                      fontSize: 13,
                      textTransform: "capitalize",
                      flex: 1,
                    }}
                    numberOfLines={1}
                  >
                    {pr.exerciseName}
                  </Text>
                  <Text style={{ color: "#888888", fontSize: 12 }}>
                    {pr.old1RM > 0 ? `${pr.old1RM} →` : ""} {pr.new1RM} kg
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Close button */}
          <TouchableOpacity
            onPress={onClose}
            style={{
              backgroundColor: "#FF5A00",
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 15 }}>
              Fechar
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function StatCard({
  icon,
  label,
  value,
  isDark,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  isDark: boolean;
}) {
  return (
    <View
      style={{
        flex: 1,
        minWidth: "45%" as any,
        backgroundColor: isDark ? "#252525" : "#F5F5F5",
        borderRadius: 14,
        padding: 14,
        alignItems: "center",
        gap: 6,
      }}
    >
      {icon}
      <Text
        style={{
          color: isDark ? "#FFFFFF" : "#111111",
          fontWeight: "800",
          fontSize: 18,
        }}
      >
        {value}
      </Text>
      <Text style={{ color: "#888888", fontSize: 11 }}>{label}</Text>
    </View>
  );
}

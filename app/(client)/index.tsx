import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Dimensions,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState, useMemo, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import { ClientFileUploadSheet } from "@/components/ClientFileUploadSheet";
import { supabase } from "@/lib/supabase";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useClientFiles, useMarkFileRead, useUnreadCount } from "@/hooks/useClientFiles";
import { FileViewerModal } from "@/components/FileViewerModal";
import type { ClientFile } from "@/types/database";
import {
  Dumbbell,
  Bell,
  FolderOpen,
  FileText,
  ChevronRight,
  Upload,
  Check,
  X,
  Search,
} from "lucide-react-native";
import Svg, { Polyline, Line, Text as SvgText, Circle } from "react-native-svg";
import type { WorkoutPlan, WorkoutDay, WorkoutDayExercise, BodyMeasurement } from "@/types/database";
import { useTheme } from "@/context/ThemeContext";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h${m > 0 ? `${m.toString().padStart(2, "0")}m` : ""}`;
  return `${m}min`;
}

// ─── Weight Chart Component ──────────────────────────────────────────────────

function WeightChart({
  measurements,
  isDark,
}: {
  measurements: BodyMeasurement[];
  isDark: boolean;
}) {
  const screenWidth = Dimensions.get("window").width;
  const W = screenWidth - 80;
  const H = 140;
  const PAD_L = 35;
  const PAD_R = 10;
  const PAD_T = 15;
  const PAD_B = 25;

  const points = measurements
    .filter((m) => m.weight_kg != null)
    .map((m) => ({
      date: new Date(m.measured_at),
      weight: m.weight_kg as number,
    }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (points.length < 2) return null;

  const weights = points.map((p) => p.weight);
  const minW = Math.floor(Math.min(...weights) - 1);
  const maxW = Math.ceil(Math.max(...weights) + 1);
  const rangeW = maxW - minW || 1;

  const minT = points[0].date.getTime();
  const maxT = points[points.length - 1].date.getTime();
  const rangeT = maxT - minT || 1;

  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  const svgPoints = points.map((p) => {
    const x = PAD_L + ((p.date.getTime() - minT) / rangeT) * chartW;
    const y = PAD_T + (1 - (p.weight - minW) / rangeW) * chartH;
    return { x, y, weight: p.weight, date: p.date };
  });

  const polylineStr = svgPoints.map((p) => `${p.x},${p.y}`).join(" ");

  // Y-axis labels (3 ticks)
  const yTicks = [minW, minW + rangeW / 2, maxW].map((v) => parseFloat(v.toFixed(1)));

  // X-axis labels (first and last month)
  const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  const first = points[0].date;
  const last = points[points.length - 1].date;
  const delta = last.getTime() - first.getTime();
  const current = points[points.length - 1];

  return (
    <View style={{ marginBottom: 5 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
        <Text style={{ color: isDark ? "#FFFFFF" : "#111111", fontSize: 22, fontWeight: "800" }}>
          {current.weight} kg
        </Text>
        {points.length >= 2 && (
          <Text
            style={{
              color: current.weight <= points[0].weight ? "#22C55E" : "#EF4444",
              fontSize: 12,
              fontWeight: "600",
            }}
          >
            {current.weight <= points[0].weight ? "↓" : "↑"}{" "}
            {Math.abs(current.weight - points[0].weight).toFixed(1)} kg
          </Text>
        )}
      </View>
      <Svg width={W} height={H}>
        {/* Grid lines */}
        {yTicks.map((tick) => {
          const y = PAD_T + (1 - (tick - minW) / rangeW) * chartH;
          return (
            <Line
              key={tick}
              x1={PAD_L}
              y1={y}
              x2={W - PAD_R}
              y2={y}
              stroke={isDark ? "#252525" : "#E0E0E0"}
              strokeWidth={1}
            />
          );
        })}
        {/* Y labels */}
        {yTicks.map((tick) => {
          const y = PAD_T + (1 - (tick - minW) / rangeW) * chartH;
          return (
            <SvgText
              key={`label-${tick}`}
              x={PAD_L - 6}
              y={y + 4}
              fill={isDark ? "#606060" : "#999999"}
              fontSize={9}
              textAnchor="end"
            >
              {tick}
            </SvgText>
          );
        })}
        {/* X labels */}
        <SvgText x={PAD_L} y={H - 4} fill={isDark ? "#606060" : "#999999"} fontSize={9}>
          {months[first.getMonth()]}
        </SvgText>
        <SvgText x={W - PAD_R} y={H - 4} fill={isDark ? "#606060" : "#999999"} fontSize={9} textAnchor="end">
          {months[last.getMonth()]}
        </SvgText>
        {/* Line */}
        <Polyline
          points={polylineStr}
          fill="none"
          stroke="#FF5A00"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Dots */}
        {svgPoints.map((p, i) => (
          <Circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={3.5}
            fill="#FF5A00"
            stroke={isDark ? "#1A1A1A" : "#F0F0F0"}
            strokeWidth={2}
          />
        ))}
      </Svg>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ClientHome() {
  const { profile } = useAuth();
  const { isDark } = useTheme();
  const queryClient = useQueryClient();
  const { data: unreadCount } = useUnreadCount(profile?.id, "client");
  const insets = useSafeAreaInsets();
  const [showUpload, setShowUpload] = useState(false);
  const [viewingFile, setViewingFile] = useState<ClientFile | null>(null);
  const [showFilesModal, setShowFilesModal] = useState(false);
  const [filesSearch, setFilesSearch] = useState("");
  const [dayDurations, setDayDurations] = useState<Map<string, number>>(new Map());
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["active-plan"] }),
      queryClient.invalidateQueries({ queryKey: ["plan-days"] }),
      queryClient.invalidateQueries({ queryKey: ["week-logs"] }),
      queryClient.invalidateQueries({ queryKey: ["my-last-measurement"] }),
      queryClient.invalidateQueries({ queryKey: ["weight-history-6m"] }),
      queryClient.invalidateQueries({ queryKey: ["client-files"] }),
    ]);
    setRefreshing(false);
  }, [queryClient]);

  const today = new Date().toISOString().split("T")[0];

  // ── Queries ──────────────────────────────────────────────────────────────

  const { data: activePlan } = useQuery({
    queryKey: ["active-plan", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_plans")
        .select("*")
        .eq("client_id", profile!.id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      if (error) return null;
      return data as WorkoutPlan | null;
    },
    enabled: !!profile?.id,
  });

  const { data: days } = useQuery({
    queryKey: ["plan-days", activePlan?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_days")
        .select("*, workout_day_exercises(*)")
        .eq("workout_plan_id", activePlan!.id)
        .order("day_number");
      if (error) throw error;
      return data as (WorkoutDay & { workout_day_exercises: WorkoutDayExercise[] })[];
    },
    enabled: !!activePlan?.id,
  });

  // Week logs for progress card
  const weekStart = useMemo(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d);
    monday.setDate(diff);
    return monday.toISOString().split("T")[0];
  }, [today]);

  const allExerciseIds = (days ?? []).flatMap((d) =>
    (d.workout_day_exercises ?? []).map((e) => e.id)
  );

  const { data: weekLogs } = useQuery({
    queryKey: ["week-logs", activePlan?.id, weekStart],
    queryFn: async () => {
      if (!allExerciseIds.length) return [] as { workout_day_exercise_id: string; session_date: string }[];
      const { data, error } = await supabase
        .from("workout_exercise_logs")
        .select("workout_day_exercise_id, session_date")
        .in("workout_day_exercise_id", allExerciseIds)
        .eq("client_id", profile!.id)
        .gte("session_date", weekStart);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!activePlan?.id && !!profile?.id && allExerciseIds.length > 0,
  });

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

  // Load durations on focus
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

  const sixMonthsAgo = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 6);
    return d.toISOString();
  }, []);

  const { data: weightHistory } = useQuery({
    queryKey: ["weight-history-6m", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("body_measurements")
        .select("weight_kg, measured_at")
        .eq("client_id", profile!.id)
        .gte("measured_at", sixMonthsAgo)
        .not("weight_kg", "is", null)
        .order("measured_at", { ascending: true });
      if (error) return [];
      return data as BodyMeasurement[];
    },
    enabled: !!profile?.id,
  });

  // PT profile
  const { data: clientProfile } = useQuery({
    queryKey: ["my-client-profile", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_profiles")
        .select("pt_id")
        .eq("profile_id", profile!.id)
        .single();
      if (error) return null;
      return data as { pt_id: string };
    },
    enabled: !!profile?.id,
  });

  // Files
  const { data: allFiles } = useClientFiles(profile?.id);
  const markFileRead = useMarkFileRead();

  const FILES_PREVIEW = 3;
  const visibleFiles = (allFiles ?? []).slice(0, FILES_PREVIEW);
  const hasMoreFiles = (allFiles?.length ?? 0) > FILES_PREVIEW;

  const ptFilesCount = (allFiles ?? []).filter(
    (f) => f.uploaded_by !== profile?.id
  ).length;

  const filteredModalFiles = (allFiles ?? []).filter((f) =>
    f.filename.toLowerCase().includes(filesSearch.toLowerCase()) ||
    (f.description ?? "").toLowerCase().includes(filesSearch.toLowerCase())
  );

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FF5A00"
            colors={["#FF5A00"]}
          />
        }
      >
        {/* Header */}
        <View className="pt-4 pb-6 flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <Text style={{ fontWeight: "900", fontSize: 20, letterSpacing: 1.5, color: isDark ? "#FFFFFF" : "#000000" }}>
              CONDEYS
            </Text>
            <View style={{ width: 1, height: 20, backgroundColor: isDark ? "#2E2E2E" : "#E0E0E0" }} />
            <View>
              <Text className="text-text-muted text-xs">{greeting}</Text>
              <Text className="text-text-primary text-base font-bold">
                {profile?.full_name?.split(" ")[0] ?? "Atleta"}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/(client)/notifications")}
            className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
          >
            <Bell color={isDark ? "#606060" : "#888888"} size={18} />
            {(unreadCount ?? 0) > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: 6,
                  right: 6,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: "#FF5A00",
                }}
              />
            )}
          </TouchableOpacity>
        </View>

        {/* ── Weekly Progress Card ─────────────────────────────────── */}
        {activePlan && days && days.length > 0 && (
          <View
            style={{
              backgroundColor: isDark ? "#1A1A1A" : "#F0F0F0",
              borderRadius: 20,
              padding: 20,
              marginBottom: 20,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <Text style={{ color: isDark ? "#FFFFFF" : "#111111", fontSize: 17, fontWeight: "800" }}>
                Progresso Semanal
              </Text>
              <Text style={{ color: "#FF5A00", fontSize: 15, fontWeight: "700" }}>
                {completedDayIds.size}/{activePlan.days_per_week} 🏋️
              </Text>
            </View>

            <View style={{ flexDirection: "row", justifyContent: "center", gap: 12 }}>
              {days.map((d) => {
                const done = completedDayIds.has(d.id);
                const shortName = d.name
                  ? d.name.length > 5 ? d.name.slice(0, 5) : d.name
                  : `Dia ${d.day_number}`;
                const duration = dayDurations.get(d.id);
                return (
                  <View key={d.id} style={{ alignItems: "center", flex: 1 }}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        borderWidth: 3,
                        borderColor: done ? "#22C55E" : "#FF5A00",
                        backgroundColor: done ? "#22C55E" : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {done ? (
                        <Check color="#FFFFFF" size={18} />
                      ) : (
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#FF5A00" }} />
                      )}
                    </View>
                    <Text
                      style={{
                        color: done ? "#22C55E" : isDark ? "#A0A0A0" : "#666666",
                        fontSize: 10,
                        fontWeight: "600",
                        marginTop: 6,
                        textAlign: "center",
                      }}
                      numberOfLines={1}
                    >
                      {shortName}
                    </Text>
                    {done && duration && (
                      <Text style={{ color: isDark ? "#606060" : "#999999", fontSize: 9, marginTop: 1 }}>
                        {formatDuration(duration)}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>

            <View style={{ flexDirection: "row", justifyContent: "center", gap: 20, marginTop: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#22C55E" }} />
                <Text style={{ color: isDark ? "#606060" : "#999999", fontSize: 10 }}>Concluído</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: "#FF5A00" }} />
                <Text style={{ color: isDark ? "#606060" : "#999999", fontSize: 10 }}>Pendente</Text>
              </View>
            </View>
          </View>
        )}

        {/* Active Plan */}
        <View className="mb-5">
          <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mb-3">
            Plano ativo
          </Text>
          {activePlan ? (
            <TouchableOpacity onPress={() => router.push("/(client)/workout")}>
              <Card elevated>
                <View className="flex-row items-center gap-4">
                  <View className="w-12 h-12 bg-primary/20 rounded-2xl items-center justify-center">
                    <Dumbbell color="#FF5A00" size={22} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-text-primary font-semibold text-base">
                      {activePlan.name}
                    </Text>
                    <Text className="text-primary text-sm font-medium mt-0.5">
                      Treinar agora →
                    </Text>
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          ) : (
            <Card elevated>
              <Text className="text-text-muted text-sm text-center py-2">
                Ainda não tens um plano atribuído.
              </Text>
            </Card>
          )}
        </View>

        {/* ── Weight Chart ──────────────────────────────────────────── */}
        {weightHistory && weightHistory.length >= 2 && (
          <View className="mb-5">
            <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mb-3">
              Evolução do peso
            </Text>
            <Card elevated>
              <WeightChart measurements={weightHistory} isDark={isDark} />
              <TouchableOpacity
                onPress={() => router.push("/(client)/progress")}
                className="mt-3 flex-row items-center justify-center gap-1.5 bg-primary/10 rounded-xl py-2.5"
              >
                <Text className="text-primary text-sm font-semibold">Ver mais dados de progresso</Text>
                <ChevronRight color="#FF5A00" size={14} />
              </TouchableOpacity>
            </Card>
          </View>
        )}

        {/* ── Ficheiros (últimos 3 + ver mais) ──────────────────────── */}
        <View className="mb-8">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest">
              Ficheiros
            </Text>
            <View className="flex-row items-center gap-2">
              {ptFilesCount > 0 && (
                <View className="bg-primary/10 rounded-lg px-2 py-1">
                  <Text className="text-primary text-xs font-semibold">
                    {ptFilesCount} do PT
                  </Text>
                </View>
              )}
              <TouchableOpacity
                onPress={() => setShowUpload(true)}
                disabled={!clientProfile}
                className="flex-row items-center gap-1.5 bg-surface-elevated border border-surface-border rounded-xl px-3 py-1.5"
              >
                <Upload color="#A0A0A0" size={13} />
                <Text className="text-text-secondary text-xs font-semibold">
                  Enviar
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {(allFiles ?? []).length > 0 ? (
            <View className="gap-2.5">
              {visibleFiles.map((file) => {
                const isFromPT = file.uploaded_by !== profile?.id;
                const isUnread = isFromPT && !file.read_at;
                return (
                  <TouchableOpacity
                    key={file.id}
                    onPress={() => {
                      if (isUnread) markFileRead.mutate(file.id);
                      setViewingFile(file);
                    }}
                  >
                    <Card elevated>
                      <View className="flex-row items-center gap-3">
                        <View className="w-9 h-9 bg-surface-border rounded-xl items-center justify-center">
                          <FileText color="#A0A0A0" size={16} />
                        </View>
                        <View className="flex-1">
                          <Text
                            className="text-text-primary font-semibold text-sm"
                            numberOfLines={1}
                          >
                            {file.filename}
                          </Text>
                          <View className="flex-row items-center gap-1.5 mt-0.5 flex-wrap">
                            {isFromPT && (
                              <View className="bg-primary/10 rounded px-1.5 py-0.5">
                                <Text className="text-primary text-[10px] font-semibold">
                                  Do PT
                                </Text>
                              </View>
                            )}
                            {isUnread && (
                              <View className="bg-primary rounded px-1.5 py-0.5">
                                <Text className="text-white text-[10px] font-bold">
                                  Novo
                                </Text>
                              </View>
                            )}
                            <Text className="text-text-muted text-xs">
                              {new Date(file.created_at).toLocaleDateString("pt-PT")}
                            </Text>
                          </View>
                          {file.description && (
                            <Text className="text-text-muted text-xs mt-0.5" numberOfLines={1}>
                              {file.description}
                            </Text>
                          )}
                        </View>
                        <ChevronRight color="#404040" size={16} />
                      </View>
                    </Card>
                  </TouchableOpacity>
                );
              })}
              {hasMoreFiles && (
                <TouchableOpacity
                  onPress={() => { setFilesSearch(""); setShowFilesModal(true); }}
                  className="py-2 items-center"
                >
                  <Text className="text-primary text-sm font-semibold">
                    Ver mais ({(allFiles?.length ?? 0) - FILES_PREVIEW} ficheiro{(allFiles?.length ?? 0) - FILES_PREVIEW !== 1 ? "s" : ""})
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => setShowUpload(true)}
              disabled={!clientProfile}
              className="border-2 border-dashed border-surface-border rounded-2xl p-5 items-center gap-2"
            >
              <FolderOpen color="#606060" size={22} />
              <Text className="text-text-muted text-sm text-center">
                Ainda não tens documentos.{"\n"}Toca para enviar ao teu PT.
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* ── Files Modal (search + full list) ──────────────────────── */}
      <Modal
        visible={showFilesModal}
        animationType="slide"
        onRequestClose={() => setShowFilesModal(false)}
      >
        <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
          <View className="px-5 pt-4 pb-3 flex-row items-center gap-3">
            <TouchableOpacity
              onPress={() => setShowFilesModal(false)}
              className="w-9 h-9 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
            >
              <X color="#A0A0A0" size={18} />
            </TouchableOpacity>
            <Text className="text-text-primary text-lg font-bold flex-1">
              Ficheiros
            </Text>
            <Text className="text-text-muted text-xs">
              {filteredModalFiles.length} resultado{filteredModalFiles.length !== 1 ? "s" : ""}
            </Text>
          </View>
          <View className="px-5 mb-3">
            <View className="bg-surface-elevated border border-surface-border rounded-2xl flex-row items-center px-4 gap-3">
              <Search color="#606060" size={18} />
              <TextInput
                className="flex-1 py-3.5 text-text-primary text-base"
                placeholder="Pesquisar ficheiro..."
                placeholderTextColor="#606060"
                value={filesSearch}
                onChangeText={setFilesSearch}
                autoFocus
              />
              {filesSearch.length > 0 && (
                <TouchableOpacity onPress={() => setFilesSearch("")}>
                  <X color="#606060" size={16} />
                </TouchableOpacity>
              )}
            </View>
          </View>
          <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
            <View className="gap-2.5 pb-8">
              {filteredModalFiles.map((file) => {
                const isFromPT = file.uploaded_by !== profile?.id;
                const isUnread = isFromPT && !file.read_at;
                return (
                  <TouchableOpacity
                    key={file.id}
                    onPress={() => {
                      if (isUnread) markFileRead.mutate(file.id);
                      setShowFilesModal(false);
                      setViewingFile(file);
                    }}
                  >
                    <Card elevated>
                      <View className="flex-row items-center gap-3">
                        <View className="w-9 h-9 bg-surface-border rounded-xl items-center justify-center">
                          <FileText color="#A0A0A0" size={16} />
                        </View>
                        <View className="flex-1">
                          <Text className="text-text-primary font-semibold text-sm" numberOfLines={1}>
                            {file.filename}
                          </Text>
                          <View className="flex-row items-center gap-1.5 mt-0.5 flex-wrap">
                            {isFromPT && (
                              <View className="bg-primary/10 rounded px-1.5 py-0.5">
                                <Text className="text-primary text-[10px] font-semibold">Do PT</Text>
                              </View>
                            )}
                            {isUnread && (
                              <View className="bg-primary rounded px-1.5 py-0.5">
                                <Text className="text-white text-[10px] font-bold">Novo</Text>
                              </View>
                            )}
                            <Text className="text-text-muted text-xs">
                              {new Date(file.created_at).toLocaleDateString("pt-PT")}
                            </Text>
                          </View>
                          {file.description && (
                            <Text className="text-text-muted text-xs mt-0.5" numberOfLines={1}>
                              {file.description}
                            </Text>
                          )}
                        </View>
                        <ChevronRight color="#404040" size={16} />
                      </View>
                    </Card>
                  </TouchableOpacity>
                );
              })}
              {filteredModalFiles.length === 0 && (
                <View className="items-center py-12">
                  <Text className="text-text-muted text-sm text-center">
                    {filesSearch ? "Nenhum ficheiro encontrado." : "Sem ficheiros."}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>

      {clientProfile && profile && (
        <ClientFileUploadSheet
          visible={showUpload}
          onClose={() => setShowUpload(false)}
          clientId={profile.id}
          ptId={clientProfile.pt_id}
          uploadedBy={profile.id}
          uploaderRole="client"
          title="Enviar documento ao PT"
          descriptionRequired
        />
      )}

      <FileViewerModal
        file={viewingFile}
        onClose={() => setViewingFile(null)}
      />
    </SafeAreaView>
  );
}

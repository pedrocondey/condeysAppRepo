import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  Dimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/context/ThemeContext";
import { Card } from "@/components/ui/Card";
import { AnamneseModal } from "@/components/AnamneseModal";
import { ClientFileUploadSheet } from "@/components/ClientFileUploadSheet";
import {
  ArrowLeft,
  Dumbbell,
  TrendingUp,
  Calendar,
  Activity,
  ChevronRight,
  BarChart2,
  Scale,
  ClipboardList,
  FolderOpen,
  FileText,
  Search,
  X,
} from "lucide-react-native";
import { useClientFiles, useDeleteClientFile, useMarkFileRead } from "@/hooks/useClientFiles";
import { FileViewerModal } from "@/components/FileViewerModal";
import { ClientProgressModal } from "@/components/ClientProgressModal";
import type { Profile, WorkoutPlan, BodyMeasurement, Anamnese, ClientFile } from "@/types/database";
import Svg, { Polyline, Line, Text as SvgText, Circle } from "react-native-svg";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

// ─── Section Header ───────────────────────────────────────────────────────────

function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between mb-3">
      <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest">
        {title}
      </Text>
      {!!actionLabel && !!onAction && (
        <TouchableOpacity onPress={onAction}>
          <Text className="text-primary text-sm font-semibold">{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Placeholder Card ─────────────────────────────────────────────────────────

function PlaceholderCard({
  icon,
  label,
  description,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
}) {
  return (
    <Card elevated>
      <View className="flex-row items-center gap-3.5 opacity-50">
        <View className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center">
          {icon}
        </View>
        <View className="flex-1">
          <Text className="text-text-primary font-semibold text-sm">{label}</Text>
          <Text className="text-text-muted text-xs mt-0.5">{description}</Text>
        </View>
        <View className="bg-surface-elevated border border-surface-border rounded-lg px-2 py-1">
          <Text className="text-text-muted text-xs">Em breve</Text>
        </View>
      </View>
    </Card>
  );
}

// ─── Weight Chart ─────────────────────────────────────────────────────────────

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

  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  const minT = points[0].date.getTime();
  const maxT = points[points.length - 1].date.getTime();
  const rangeT = maxT - minT || 1;

  const svgPoints = points.map((p) => ({
    x: PAD_L + ((p.date.getTime() - minT) / rangeT) * chartW,
    y: PAD_T + (1 - (p.weight - minW) / rangeW) * chartH,
    weight: p.weight,
    date: p.date,
  }));

  const polyline = svgPoints.map((p) => `${p.x},${p.y}`).join(" ");
  const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const yLabels = [maxW, Math.round((maxW + minW) / 2), minW];

  return (
    <View>
      <Svg width={W} height={H}>
        {yLabels.map((label, i) => {
          const y = PAD_T + (i / (yLabels.length - 1)) * chartH;
          return (
            <Line key={i} x1={PAD_L} y1={y} x2={W - PAD_R} y2={y}
              stroke={isDark ? "#252525" : "#E0E0E0"} strokeWidth={1}
            />
          );
        })}
        {yLabels.map((label, i) => {
          const y = PAD_T + (i / (yLabels.length - 1)) * chartH;
          return (
            <SvgText key={i} x={2} y={y + 4} fill={isDark ? "#606060" : "#999"} fontSize={9}>
              {label}
            </SvgText>
          );
        })}
        <Polyline points={polyline} fill="none" stroke="#FF5A00" strokeWidth={2.5}
          strokeLinecap="round" strokeLinejoin="round"
        />
        {svgPoints.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={3.5} fill="#FF5A00"
            stroke={isDark ? "#1A1A1A" : "#FFFFFF"} strokeWidth={1.5}
          />
        ))}
        <SvgText x={PAD_L} y={H - 4} fill={isDark ? "#606060" : "#999"} fontSize={9}>
          {months[points[0].date.getMonth()]}
        </SvgText>
        <SvgText x={W - PAD_R} y={H - 4} fill={isDark ? "#606060" : "#999"} fontSize={9} textAnchor="end">
          {months[points[points.length - 1].date.getMonth()]}
        </SvgText>
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
        <View>
          <Text style={{ color: isDark ? "#606060" : "#999", fontSize: 10 }}>Início</Text>
          <Text style={{ color: isDark ? "#A0A0A0" : "#666", fontSize: 12, fontWeight: "700" }}>
            {points[0].weight} kg
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: isDark ? "#606060" : "#999", fontSize: 10 }}>Atual</Text>
          <Text style={{ color: "#FF5A00", fontSize: 12, fontWeight: "700" }}>
            {points[points.length - 1].weight} kg
          </Text>
        </View>
      </View>
    </View>
  );
}

// ─── Adherence Chart ──────────────────────────────────────────────────────────

function AdherenceChart({
  weeks,
  isDark,
}: {
  weeks: { label: string; pct: number }[];
  isDark: boolean;
}) {
  if (weeks.length === 0) return null;

  const screenWidth = Dimensions.get("window").width;
  const W = screenWidth - 80;
  const H = 190;
  const PAD_L = 36;
  const PAD_R = 10;
  const PAD_T = 16;
  const PAD_B = 28;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  const n = weeks.length;

  const toX = (i: number) =>
    n === 1 ? PAD_L + chartW / 2 : PAD_L + (i / (n - 1)) * chartW;
  const toY = (pct: number) => PAD_T + (1 - Math.max(0, Math.min(100, pct)) / 100) * chartH;

  // Average
  const avg = Math.round(weeks.reduce((s, w) => s + w.pct, 0) / n);
  const avgColor = avg >= 80 ? "#22C55E" : avg >= 50 ? "#FF5A00" : "#EF4444";

  // Linear regression for trend line
  let trendPolyline: string | null = null;
  let trendSlope = 0;
  if (n >= 2) {
    const sumX = (n * (n - 1)) / 2;
    const sumY = weeks.reduce((s, w) => s + w.pct, 0);
    const sumXY = weeks.reduce((s, w, i) => s + i * w.pct, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;
    trendSlope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - trendSlope * sumX) / n;
    const y0 = intercept;
    const y1 = intercept + trendSlope * (n - 1);
    trendPolyline = `${toX(0)},${toY(y0)} ${toX(n - 1)},${toY(y1)}`;
  }

  const dotColor = (pct: number) =>
    pct >= 80 ? "#22C55E" : pct >= 50 ? "#FF5A00" : pct > 0 ? "#EF4444" : isDark ? "#333" : "#CCC";

  const showLabel = (i: number) => n <= 8 || i % 2 === 0 || i === n - 1;

  const gridPcts = [0, 25, 50, 75, 100];

  const trendLabel = trendSlope > 2 ? "↑ A melhorar" : trendSlope < -2 ? "↓ A piorar" : "→ Estável";
  const trendColor = trendSlope > 2 ? "#22C55E" : trendSlope < -2 ? "#EF4444" : "#A0A0A0";

  return (
    <View>
      <Svg width={W} height={H}>
        {/* Grid lines */}
        {gridPcts.map((pct) => (
          <Line
            key={`grid-${pct}`}
            x1={PAD_L} y1={toY(pct)} x2={W - PAD_R} y2={toY(pct)}
            stroke={isDark ? "#252525" : "#EBEBEB"}
            strokeWidth={pct === 0 ? 1.5 : 1}
          />
        ))}
        {/* Y-axis labels */}
        {gridPcts.map((pct) => (
          <SvgText
            key={`ylbl-${pct}`}
            x={PAD_L - 4} y={toY(pct) + 3}
            fill={isDark ? "#606060" : "#AAAAAA"}
            fontSize={8} textAnchor="end"
          >
            {pct}%
          </SvgText>
        ))}
        {/* Average line (dashed) */}
        <Line
          x1={PAD_L} y1={toY(avg)} x2={W - PAD_R} y2={toY(avg)}
          stroke={avgColor} strokeWidth={1.5} strokeDasharray="6 4" strokeOpacity={0.8}
        />
        {/* Trend line (dashed) */}
        {trendPolyline && (
          <Polyline
            points={trendPolyline}
            fill="none"
            stroke={trendColor}
            strokeWidth={1.5}
            strokeDasharray="3 4"
            strokeOpacity={0.7}
          />
        )}
        {/* Adherence line */}
        {n >= 2 && (
          <Polyline
            points={weeks.map((w, i) => `${toX(i)},${toY(w.pct)}`).join(" ")}
            fill="none"
            stroke="#FF5A00"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {/* Dots */}
        {weeks.map((w, i) => (
          <Circle
            key={`dot-${i}`}
            cx={toX(i)} cy={toY(w.pct)}
            r={3.5}
            fill={dotColor(w.pct)}
            stroke={isDark ? "#1A1A1A" : "#FFFFFF"}
            strokeWidth={1.5}
          />
        ))}
        {/* X-axis labels */}
        {weeks.map((w, i) =>
          showLabel(i) ? (
            <SvgText
              key={`xlbl-${i}`}
              x={toX(i)} y={H - 6}
              fill={isDark ? "#606060" : "#AAAAAA"}
              fontSize={7} textAnchor="middle"
            >
              {w.label}
            </SvgText>
          ) : null
        )}
      </Svg>
      {/* Legend */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingHorizontal: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <View style={{ width: 16, height: 2, backgroundColor: avgColor, borderRadius: 1 }} />
          <Text style={{ color: isDark ? "#A0A0A0" : "#666", fontSize: 11 }}>
            Média:{" "}
            <Text style={{ color: avgColor, fontWeight: "700" }}>{avg}%</Text>
          </Text>
        </View>
        {n >= 2 && (
          <Text style={{ color: trendColor, fontSize: 11, fontWeight: "700" }}>
            {trendLabel}
          </Text>
        )}
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ClientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile: ptProfile } = useAuth();
  const queryClient = useQueryClient();
  const [showAnamnese, setShowAnamnese] = useState(false);
  const [anamneseStartInEdit, setAnamneseStartInEdit] = useState(false);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [viewingFile, setViewingFile] = useState<ClientFile | null>(null);
  const [showPlansModal, setShowPlansModal] = useState(false);
  const [plansSearch, setPlansSearch] = useState("");
  const [showFilesModal, setShowFilesModal] = useState(false);
  const [filesSearch, setFilesSearch] = useState("");
  const [showProgressModal, setShowProgressModal] = useState(false);
  const insets = useSafeAreaInsets();

  const { data: clientFiles } = useClientFiles(id);
  const deleteFile = useDeleteClientFile();
  const markFileRead = useMarkFileRead();

  const { data: clientProfile, isLoading } = useQuery({
    queryKey: ["client-profile", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data as Profile;
    },
    enabled: !!id,
  });

  const { data: assignedPlans } = useQuery({
    queryKey: ["client-plans", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_plans")
        .select("*")
        .eq("client_id", id)
        .eq("is_active", true);
      if (error) throw error;
      return data as WorkoutPlan[];
    },
    enabled: !!id,
  });

  // Compute active plan early so adherenceLogs query can use it
  const todayISO = new Date().toISOString().split("T")[0];
  const currentPlan = (assignedPlans ?? []).find(
    (p) => p.start_date <= todayISO && (!p.end_date || p.end_date >= todayISO)
  ) ?? (assignedPlans?.[0] ?? null);

  const { data: measurementsCount } = useQuery({
    queryKey: ["measurements-count", id],
    queryFn: async () => {
      const { count } = await supabase
        .from("body_measurements")
        .select("id", { count: "exact" })
        .eq("client_id", id);
      return count ?? 0;
    },
    enabled: !!id,
  });

  const { data: sessionsCount } = useQuery({
    queryKey: ["client-sessions-count", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("workout_exercise_logs")
        .select("session_date")
        .eq("client_id", id!);
      return new Set((data ?? []).map((r) => r.session_date as string)).size;
    },
    enabled: !!id,
  });

  const { data: weightHistory } = useQuery({
    queryKey: ["client-weight-history", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("body_measurements")
        .select("weight_kg, measured_at")
        .eq("client_id", id!)
        .not("weight_kg", "is", null)
        .order("measured_at", { ascending: true });
      return (data ?? []) as BodyMeasurement[];
    },
    enabled: !!id,
  });

  const { data: adherenceLogs } = useQuery({
    queryKey: ["client-adherence-logs", id, currentPlan?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("workout_exercise_logs")
        .select("session_date")
        .eq("client_id", id!)
        .gte("session_date", currentPlan!.start_date ?? "")
        .order("session_date", { ascending: true });
      return (data ?? []) as { session_date: string }[];
    },
    enabled: !!id && !!currentPlan?.start_date,
  });

  const { data: anamnese } = useQuery({
    queryKey: ["anamnese", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("anamneses")
        .select("*")
        .eq("client_id", id)
        .maybeSingle();
      if (error) throw error;
      return (data as Anamnese) ?? null;
    },
    enabled: !!id,
  });

  // ── Plan display logic ────────────────────────────────────────────────────
  const hasMorePlans = (assignedPlans?.length ?? 0) > 1;
  const visiblePlans = currentPlan ? [currentPlan] : [];

  // ── Adherence weeks ────────────────────────────────────────────────────────
  const adherenceWeeks = useMemo(() => {
    if (!currentPlan?.start_date || !currentPlan.days_per_week) return [];
    const daysPerWeek = currentPlan.days_per_week;
    const sessionSet = new Set((adherenceLogs ?? []).map((r) => r.session_date));
    const weeks: { label: string; pct: number }[] = [];

    let weekStart = getMonday(new Date(currentPlan.start_date));
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    while (weekStart <= today) {
      let done = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        if (sessionSet.has(d.toISOString().split("T")[0])) done++;
      }
      weeks.push({
        label: `${weekStart.getDate()}/${weekStart.getMonth() + 1}`,
        pct: Math.min(100, Math.round((done / daysPerWeek) * 100)),
      });
      weekStart = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    }

    return weeks.slice(-12);
  }, [adherenceLogs, currentPlan]);

  // ── File display logic ─────────────────────────────────────────────────────
  const FILES_PREVIEW = 3;
  const visibleFiles = (clientFiles ?? []).slice(0, FILES_PREVIEW);
  const hasMoreFiles = (clientFiles?.length ?? 0) > FILES_PREVIEW;

  // ── Modal filtered lists ───────────────────────────────────────────────────
  const filteredModalPlans = (assignedPlans ?? []).filter((p) =>
    p.name.toLowerCase().includes(plansSearch.toLowerCase())
  );
  const filteredModalFiles = (clientFiles ?? []).filter((f) =>
    f.filename.toLowerCase().includes(filesSearch.toLowerCase()) ||
    (f.description ?? "").toLowerCase().includes(filesSearch.toLowerCase())
  );

  const initial = clientProfile?.full_name?.[0]?.toUpperCase() ?? "?";
  const memberSince = clientProfile?.created_at
    ? new Date(clientProfile.created_at).toLocaleDateString("pt-PT", {
        month: "long",
        year: "numeric",
      })
    : null;

  const { isDark } = useTheme();

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator color="#FF5A00" size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-5 flex-row items-center gap-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-9 h-9 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
        >
          <ArrowLeft color="#fff" size={18} />
        </TouchableOpacity>
        <Text className="text-text-primary text-lg font-bold flex-1" numberOfLines={1}>
          Perfil do Cliente
        </Text>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Client Card */}
        <View className="px-5 mb-6">
          <Card elevated>
            <View className="flex-row items-center gap-4">
              <View className="w-16 h-16 bg-primary/15 rounded-2xl items-center justify-center">
                <Text className="text-primary text-2xl font-bold">{initial}</Text>
              </View>
              <View className="flex-1">
                <Text className="text-text-primary text-xl font-bold">
                  {clientProfile?.full_name ?? "—"}
                </Text>
                <Text className="text-text-muted text-sm mt-0.5">
                  {clientProfile?.email}
                </Text>
                {memberSince && (
                  <View className="flex-row items-center gap-1.5 mt-1.5">
                    <Calendar color="#606060" size={12} />
                    <Text className="text-text-muted text-xs">
                      Membro desde {memberSince}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </Card>
        </View>

        {/* Quick Stats */}
        <View className="px-5 mb-6">
          <SectionHeader title="Resumo" />
          <View className="flex-row gap-3">
            <View className="flex-1 bg-surface-elevated border border-surface-border rounded-2xl p-4 items-center gap-1.5">
              <Dumbbell color="#FF5A00" size={20} />
              <Text className="text-text-primary text-xl font-bold">
                {assignedPlans?.length ?? 0}
              </Text>
              <Text className="text-text-muted text-xs text-center">
                Planos
              </Text>
            </View>
            <View className="flex-1 bg-surface-elevated border border-surface-border rounded-2xl p-4 items-center gap-1.5">
              <Scale color="#FF5A00" size={20} />
              <Text className="text-text-primary text-xl font-bold">
                {measurementsCount ?? 0}
              </Text>
              <Text className="text-text-muted text-xs text-center">
                Medições
              </Text>
            </View>
            <View className="flex-1 bg-surface-elevated border border-surface-border rounded-2xl p-4 items-center gap-1.5">
              <Activity color="#FF5A00" size={20} />
              <Text className="text-text-primary text-xl font-bold">
                {sessionsCount ?? "—"}
              </Text>
              <Text className="text-text-muted text-xs text-center">
                Treinos feitos
              </Text>
            </View>
          </View>
        </View>

        {/* Anamnese */}
        <View className="px-5 mb-6">
          <SectionHeader
            title="Anamnese"
            actionLabel={anamnese ? "Ver / Editar" : undefined}
            onAction={
              anamnese
                ? () => {
                    setAnamneseStartInEdit(false);
                    setShowAnamnese(true);
                  }
                : undefined
            }
          />
          {anamnese ? (
            <TouchableOpacity
              onPress={() => {
                setAnamneseStartInEdit(false);
                setShowAnamnese(true);
              }}
            >
              <Card elevated>
                <View className="flex-row items-center gap-3 mb-3">
                  <ClipboardList color="#FF5A00" size={14} />
                  <Text className="text-text-muted text-xs">
                    Criada em{" "}
                    {new Date(anamnese.created_at).toLocaleDateString("pt-PT")}
                    {anamnese.updated_at !== anamnese.created_at && (
                      <>
                        {" · Atualizada em "}
                        {new Date(anamnese.updated_at).toLocaleDateString("pt-PT")}
                      </>
                    )}
                  </Text>
                </View>
                <View className="flex-row flex-wrap gap-x-4 gap-y-2.5">
                  {anamnese.training_goals.length > 0 && (
                    <View>
                      <Text className="text-text-primary text-sm font-semibold">
                        {anamnese.training_goals
                          .slice(0, 2)
                          .map((g) =>
                            g === "weight_loss" ? "Perda de peso" :
                            g === "muscle_gain" ? "Ganho muscular" :
                            g === "conditioning" ? "Condicionamento" :
                            g === "health" ? "Saúde" :
                            g === "performance" ? "Performance" :
                            g === "rehab" ? "Reabilitação" :
                            g === "flexibility" ? "Flexibilidade" : "Outro"
                          )
                          .join(", ")}
                        {anamnese.training_goals.length > 2 &&
                          ` +${anamnese.training_goals.length - 2}`}
                      </Text>
                      <Text className="text-text-muted text-xs">Objetivos</Text>
                    </View>
                  )}
                  {anamnese.fitness_level && (
                    <View>
                      <Text className="text-text-primary text-sm font-semibold">
                        {anamnese.fitness_level === "beginner" ? "Iniciante" :
                         anamnese.fitness_level === "intermediate" ? "Intermédio" : "Avançado"}
                      </Text>
                      <Text className="text-text-muted text-xs">Nível</Text>
                    </View>
                  )}
                  {anamnese.training_frequency_per_week != null && (
                    <View>
                      <Text className="text-text-primary text-sm font-semibold">
                        {anamnese.training_frequency_per_week}x/sem
                      </Text>
                      <Text className="text-text-muted text-xs">Frequência</Text>
                    </View>
                  )}
                  {anamnese.terms_accepted && (
                    <View className="bg-success/10 border border-success/20 rounded-lg px-2.5 py-1.5">
                      <Text className="text-success text-xs font-semibold">
                        Termos aceites
                      </Text>
                    </View>
                  )}
                </View>
                <View className="flex-row items-center justify-end mt-3 gap-1">
                  <Text className="text-text-muted text-xs">Ver detalhes</Text>
                  <ChevronRight color="#606060" size={14} />
                </View>
              </Card>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => {
                setAnamneseStartInEdit(true);
                setShowAnamnese(true);
              }}
              className="border-2 border-dashed border-surface-border rounded-2xl p-5 items-center gap-2"
            >
              <ClipboardList color="#606060" size={22} />
              <Text className="text-text-muted text-sm">
                Sem anamnese registada. Toca para criar.
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Planos de Treino */}
        <View className="px-5 mb-6">
          <SectionHeader
            title="Planos de treino"
            actionLabel="+ Novo plano"
            onAction={() => router.push("/(pt)/workouts/create")}
          />
          <View className="gap-2.5">
            {assignedPlans && assignedPlans.length > 0 ? (
              <>
                {visiblePlans.map((plan) => (
                  <TouchableOpacity
                    key={plan.id}
                    onPress={() => router.push({
                      pathname: "/(pt)/clients/[id]/workout/[planId]",
                      params: { id: id!, planId: plan.id },
                    } as any)}
                  >
                    <Card elevated>
                      <View className="flex-row items-center gap-3">
                        <View className="w-9 h-9 bg-primary/10 rounded-xl items-center justify-center">
                          <Dumbbell color="#FF5A00" size={16} />
                        </View>
                        <View className="flex-1">
                          <Text className="text-text-primary font-semibold">
                            {plan.name}
                          </Text>
                          <Text className="text-text-muted text-xs">
                            {plan.days_per_week} dias/semana
                            {plan.start_date ? ` · desde ${new Date(plan.start_date).toLocaleDateString("pt-PT", { day: "numeric", month: "short" })}` : ""}
                          </Text>
                        </View>
                        <ChevronRight color="#404040" size={16} />
                      </View>
                    </Card>
                  </TouchableOpacity>
                ))}
                {hasMorePlans && (
                  <TouchableOpacity
                    onPress={() => { setPlansSearch(""); setShowPlansModal(true); }}
                    className="py-2 items-center"
                  >
                    <Text className="text-primary text-sm font-semibold">
                      Ver mais ({(assignedPlans?.length ?? 0) - 1} plano{(assignedPlans?.length ?? 0) - 1 !== 1 ? "s" : ""})
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <TouchableOpacity
                onPress={() => router.push("/(pt)/workouts/create")}
                className="border-2 border-dashed border-surface-border rounded-2xl p-5 items-center gap-2"
              >
                <Dumbbell color="#606060" size={22} />
                <Text className="text-text-muted text-sm">
                  Nenhum plano atribuído. Toca para criar.
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Progresso Corporal */}
        <View className="px-5 mb-6">
          <SectionHeader title="Progresso corporal" />
          {weightHistory && weightHistory.length >= 2 ? (
            <Card elevated>
              <WeightChart measurements={weightHistory} isDark={isDark} />
              <TouchableOpacity
                onPress={() => setShowProgressModal(true)}
                className="mt-3 flex-row items-center justify-center gap-1.5 bg-primary/10 rounded-xl py-2.5"
              >
                <BarChart2 color="#FF5A00" size={14} />
                <Text className="text-primary text-sm font-semibold">Ver mais métricas</Text>
                <ChevronRight color="#FF5A00" size={14} />
              </TouchableOpacity>
            </Card>
          ) : (
            <Card elevated>
              <View className="flex-row items-center gap-3 py-1">
                <TrendingUp color="#606060" size={20} />
                <Text className="text-text-muted text-sm flex-1">
                  Sem dados de peso registados.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowProgressModal(true)}
                className="mt-2 flex-row items-center justify-center gap-1.5 bg-primary/10 rounded-xl py-2.5"
              >
                <Text className="text-primary text-sm font-semibold">Ver / Registar métricas →</Text>
              </TouchableOpacity>
            </Card>
          )}
        </View>

        {/* Histórico de Treinos */}
        <View className="px-5 mb-6">
          <SectionHeader title="Histórico de treinos" />
          {currentPlan ? (
            <Card elevated>
              {adherenceWeeks.length > 0 ? (
                <AdherenceChart weeks={adherenceWeeks} isDark={isDark} />
              ) : (
                <View className="items-center py-4">
                  <Text className="text-text-muted text-sm text-center">
                    Sem sessões registadas desde o início do plano.
                  </Text>
                </View>
              )}
            </Card>
          ) : (
            <Card elevated>
              <View className="flex-row items-center gap-3 py-1">
                <Activity color="#606060" size={20} />
                <Text className="text-text-muted text-sm">Sem plano ativo.</Text>
              </View>
            </Card>
          )}
        </View>

        {/* Ficheiros */}
        <View className="px-5 mb-6">
          <SectionHeader
            title="Ficheiros"
            actionLabel="Adicionar"
            onAction={() => setShowFileUpload(true)}
          />
          <View className="gap-2.5">
            {clientFiles && clientFiles.length > 0 ? (
              <>
                {visibleFiles.map((file) => {
                  const isFromClient = file.uploaded_by === id;
                  const isUnread = isFromClient && !file.read_at;
                  return (
                    <TouchableOpacity
                      key={file.id}
                      onPress={() => {
                        if (isUnread) markFileRead.mutate(file.id);
                        setViewingFile(file);
                      }}
                      onLongPress={() => {
                        if (isFromClient) return;
                        import("react-native").then(({ Alert, Platform }) => {
                          if (Platform.OS === "web") {
                            if (window.confirm(`Eliminar "${file.filename}"?`)) {
                              deleteFile.mutate(file);
                            }
                          } else {
                            Alert.alert(
                              "Eliminar ficheiro",
                              `Eliminar "${file.filename}"?`,
                              [
                                { text: "Cancelar", style: "cancel" },
                                {
                                  text: "Eliminar",
                                  style: "destructive",
                                  onPress: () => deleteFile.mutate(file),
                                },
                              ]
                            );
                          }
                        });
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
                              {isFromClient && (
                                <View className="bg-primary/10 rounded px-1.5 py-0.5">
                                  <Text className="text-primary text-[10px] font-semibold">
                                    Do cliente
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
                              <Text
                                className="text-text-muted text-xs mt-0.5"
                                numberOfLines={1}
                              >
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
                      Ver mais ({(clientFiles?.length ?? 0) - FILES_PREVIEW} ficheiro{(clientFiles?.length ?? 0) - FILES_PREVIEW !== 1 ? "s" : ""})
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <TouchableOpacity
                onPress={() => setShowFileUpload(true)}
                className="border-2 border-dashed border-surface-border rounded-2xl p-5 items-center gap-2"
              >
                <FolderOpen color="#606060" size={22} />
                <Text className="text-text-muted text-sm">
                  Sem ficheiros. Toca para adicionar.
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

      </ScrollView>

      {ptProfile && (
        <ClientFileUploadSheet
          visible={showFileUpload}
          onClose={() => setShowFileUpload(false)}
          clientId={id!}
          ptId={ptProfile.id}
          uploadedBy={ptProfile.id}
          uploaderRole="pt"
          title="Adicionar ficheiro"
        />
      )}

      {clientProfile && ptProfile && (
        <AnamneseModal
          visible={showAnamnese}
          onClose={() => setShowAnamnese(false)}
          clientId={id!}
          ptId={ptProfile.id}
          clientProfile={clientProfile}
          anamnese={anamnese ?? null}
          startInEdit={anamneseStartInEdit}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["anamnese", id] });
          }}
        />
      )}

      <FileViewerModal
        file={viewingFile}
        onClose={() => setViewingFile(null)}
      />

      <ClientProgressModal
        visible={showProgressModal}
        onClose={() => setShowProgressModal(false)}
        clientId={id!}
        clientName={clientProfile?.full_name ?? "Cliente"}
      />

      {/* ── Plans modal ─────────────────────────────────────────────────── */}
      <Modal
        visible={showPlansModal}
        animationType="slide"
        onRequestClose={() => setShowPlansModal(false)}
      >
        <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
          <View className="px-5 pt-4 pb-3 flex-row items-center gap-3">
            <TouchableOpacity
              onPress={() => setShowPlansModal(false)}
              className="w-9 h-9 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
            >
              <X color="#A0A0A0" size={18} />
            </TouchableOpacity>
            <Text className="text-text-primary text-lg font-bold flex-1">
              Planos de treino
            </Text>
            <Text className="text-text-muted text-xs">
              {filteredModalPlans.length} resultado{filteredModalPlans.length !== 1 ? "s" : ""}
            </Text>
          </View>
          <View className="px-5 mb-3">
            <View className="bg-surface-elevated border border-surface-border rounded-2xl flex-row items-center px-4 gap-3">
              <Search color="#606060" size={18} />
              <TextInput
                className="flex-1 py-3.5 text-text-primary text-base"
                placeholder="Pesquisar plano..."
                placeholderTextColor="#606060"
                value={plansSearch}
                onChangeText={setPlansSearch}
                autoFocus
              />
              {plansSearch.length > 0 && (
                <TouchableOpacity onPress={() => setPlansSearch("")}>
                  <X color="#606060" size={16} />
                </TouchableOpacity>
              )}
            </View>
          </View>
          <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
            <View className="gap-2.5 pb-8">
              {filteredModalPlans.map((plan) => (
                <TouchableOpacity
                  key={plan.id}
                  onPress={() => { setShowPlansModal(false); router.push({ pathname: "/(pt)/clients/[id]/workout/[planId]", params: { id: id!, planId: plan.id } } as any); }}
                >
                  <Card elevated>
                    <View className="flex-row items-center gap-3">
                      <View className="w-9 h-9 bg-primary/10 rounded-xl items-center justify-center">
                        <Dumbbell color="#FF5A00" size={16} />
                      </View>
                      <View className="flex-1">
                        <Text className="text-text-primary font-semibold" numberOfLines={1}>
                          {plan.name}
                        </Text>
                        <Text className="text-text-muted text-xs mt-0.5">
                          {plan.days_per_week} dias/semana
                          {plan.start_date
                            ? ` · ${new Date(plan.start_date).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" })}`
                            : ""}
                          {plan.end_date
                            ? ` → ${new Date(plan.end_date).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" })}`
                            : ""}
                        </Text>
                      </View>
                      <ChevronRight color="#404040" size={16} />
                    </View>
                  </Card>
                </TouchableOpacity>
              ))}
              {filteredModalPlans.length === 0 && (
                <View className="items-center py-12">
                  <Text className="text-text-muted text-sm text-center">
                    {plansSearch ? "Nenhum plano encontrado." : "Sem planos atribuídos."}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* ── Files modal ──────────────────────────────────────────────────── */}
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
                const isFromClient = file.uploaded_by === id;
                const isUnread = isFromClient && !file.read_at;
                return (
                  <TouchableOpacity
                    key={file.id}
                    onPress={() => {
                      if (isUnread) markFileRead.mutate(file.id);
                      setShowFilesModal(false);
                      setViewingFile(file);
                    }}
                    onLongPress={() => {
                      if (isFromClient) return;
                      Alert.alert(
                        "Eliminar ficheiro",
                        `Eliminar "${file.filename}"?`,
                        [
                          { text: "Cancelar", style: "cancel" },
                          {
                            text: "Eliminar",
                            style: "destructive",
                            onPress: () => { deleteFile.mutate(file); },
                          },
                        ]
                      );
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
                            {isFromClient && (
                              <View className="bg-primary/10 rounded px-1.5 py-0.5">
                                <Text className="text-primary text-[10px] font-semibold">Do cliente</Text>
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
    </SafeAreaView>
  );
}

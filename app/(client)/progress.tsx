import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import React, { useState, useMemo } from "react";
import * as Crypto from "expo-crypto";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { supabase } from "@/lib/supabase";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  X,
  ChevronRight,
  ChevronLeft,
  Check,
  Camera,
  BarChart2,
  Pencil,
} from "lucide-react-native";
import {
  MeasurementPhotoPicker,
  type MeasurementPhotos,
} from "@/components/MeasurementPhotoPicker";
import Svg, { Polyline, Line, Text as SvgText, Circle } from "react-native-svg";
import { useTheme } from "@/context/ThemeContext";
import type { BodyMeasurement } from "@/types/database";
import { PhotoComparisonModal } from "@/components/PhotoComparisonModal";

const FIELDS: { key: keyof BodyMeasurement; label: string; unit: string }[] = [
  { key: "weight_kg", label: "Peso", unit: "kg" },
  { key: "chest_cm", label: "Peito", unit: "cm" },
  { key: "waist_cm", label: "Cintura", unit: "cm" },
  { key: "abdomen_cm", label: "Abdominal", unit: "cm" },
  { key: "hip_cm", label: "Anca", unit: "cm" },
  { key: "left_arm_cm", label: "Braço Esq.", unit: "cm" },
  { key: "right_arm_cm", label: "Braço Dir.", unit: "cm" },
  { key: "left_thigh_cm", label: "Perna Esq.", unit: "cm" },
  { key: "right_thigh_cm", label: "Perna Dir.", unit: "cm" },
  { key: "left_calf_cm", label: "Gémeo Esq.", unit: "cm" },
  { key: "right_calf_cm", label: "Gémeo Dir.", unit: "cm" },
];

const METRIC_COLORS: Record<string, string> = {
  weight_kg: "#FF5A00",
  chest_cm: "#3B82F6",
  waist_cm: "#22C55E",
  abdomen_cm: "#A855F7",
  hip_cm: "#EC4899",
  left_arm_cm: "#F59E0B",
  right_arm_cm: "#EAB308",
  left_thigh_cm: "#06B6D4",
  right_thigh_cm: "#14B8A6",
  left_calf_cm: "#6366F1",
  right_calf_cm: "#8B5CF6",
};

type DateFilter = "1m" | "3m" | "6m" | "1y" | "all";
const DATE_FILTERS: { key: DateFilter; label: string }[] = [
  { key: "1m", label: "1M" },
  { key: "3m", label: "3M" },
  { key: "6m", label: "6M" },
  { key: "1y", label: "1A" },
  { key: "all", label: "Tudo" },
];

function getDateThreshold(filter: DateFilter): Date | null {
  if (filter === "all") return null;
  const d = new Date();
  if (filter === "1m") d.setMonth(d.getMonth() - 1);
  if (filter === "3m") d.setMonth(d.getMonth() - 3);
  if (filter === "6m") d.setMonth(d.getMonth() - 6);
  if (filter === "1y") d.setFullYear(d.getFullYear() - 1);
  return d;
}

// ─── Multi-metric chart ─────────────────────────────────────────────────────

function MetricsChart({
  measurements,
  activeMetrics,
  isDark,
}: {
  measurements: BodyMeasurement[];
  activeMetrics: Set<string>;
  isDark: boolean;
}) {
  const screenWidth = Dimensions.get("window").width;
  const W = screenWidth - 72;
  const H = 180;
  const PAD_L = 40;
  const PAD_R = 10;
  const PAD_T = 15;
  const PAD_B = 25;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  const sorted = [...measurements].sort(
    (a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime()
  );

  if (sorted.length < 2) return null;

  // Global time range
  const minT = new Date(sorted[0].measured_at).getTime();
  const maxT = new Date(sorted[sorted.length - 1].measured_at).getTime();
  const rangeT = maxT - minT || 1;

  // Compute normalised Y per metric (each metric has its own min/max for readability)
  const metricKeys = Array.from(activeMetrics);

  // Build series data
  const series = metricKeys.map((key) => {
    const points = sorted
      .filter((m) => (m as any)[key] != null)
      .map((m) => ({
        t: new Date(m.measured_at).getTime(),
        v: (m as any)[key] as number,
      }));
    if (points.length < 2) return null;

    const values = points.map((p) => p.v);
    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const rangeV = maxV - minV || 1;

    const svgPoints = points.map((p) => ({
      x: PAD_L + ((p.t - minT) / rangeT) * chartW,
      y: PAD_T + (1 - (p.v - minV) / rangeV) * chartH,
      v: p.v,
    }));

    return {
      key,
      color: METRIC_COLORS[key] ?? "#888",
      polyline: svgPoints.map((p) => `${p.x},${p.y}`).join(" "),
      dots: svgPoints,
      last: points[points.length - 1].v,
      first: points[0].v,
    };
  }).filter(Boolean) as {
    key: string;
    color: string;
    polyline: string;
    dots: { x: number; y: number; v: number }[];
    last: number;
    first: number;
  }[];

  if (series.length === 0) return null;

  // X-axis months
  const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const firstDate = new Date(sorted[0].measured_at);
  const lastDate = new Date(sorted[sorted.length - 1].measured_at);

  // Grid Y lines (simple: 3 horizontal lines)
  const gridYs = [PAD_T, PAD_T + chartH / 2, PAD_T + chartH];

  return (
    <View>
      <Svg width={W} height={H}>
        {/* Grid */}
        {gridYs.map((y, i) => (
          <Line
            key={i}
            x1={PAD_L}
            y1={y}
            x2={W - PAD_R}
            y2={y}
            stroke={isDark ? "#252525" : "#E0E0E0"}
            strokeWidth={1}
          />
        ))}
        {/* X labels */}
        <SvgText x={PAD_L} y={H - 4} fill={isDark ? "#606060" : "#999"} fontSize={9}>
          {months[firstDate.getMonth()]} {firstDate.getFullYear() !== lastDate.getFullYear() ? firstDate.getFullYear().toString().slice(2) : ""}
        </SvgText>
        <SvgText x={W - PAD_R} y={H - 4} fill={isDark ? "#606060" : "#999"} fontSize={9} textAnchor="end">
          {months[lastDate.getMonth()]}
        </SvgText>
        {/* Lines per metric */}
        {series.map((s) => (
          <Polyline
            key={s.key}
            points={s.polyline}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {/* Dots per metric */}
        {series.map((s) =>
          s.dots.map((d, i) => (
            <Circle
              key={`${s.key}-${i}`}
              cx={d.x}
              cy={d.y}
              r={3}
              fill={s.color}
              stroke={isDark ? "#1A1A1A" : "#FFFFFF"}
              strokeWidth={1.5}
            />
          ))
        )}
      </Svg>

      {/* Legend + delta */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        {series.map((s) => {
          const field = FIELDS.find((f) => f.key === s.key);
          const delta = s.last - s.first;
          const sign = delta > 0 ? "+" : "";
          return (
            <View key={s.key} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.color }} />
              <Text style={{ color: isDark ? "#A0A0A0" : "#666", fontSize: 11, fontWeight: "600" }}>
                {field?.label ?? s.key}
              </Text>
              <Text style={{ color: delta <= 0 ? "#22C55E" : "#EF4444", fontSize: 10, fontWeight: "600" }}>
                {sign}{delta.toFixed(1)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ─── Upload helper ────────────────────────────────────────────────────────────

async function uploadPhoto(
  localUri: string,
  storagePath: string
): Promise<void> {
  // arrayBuffer() is required on React Native (Hermes) — blob() uploads as empty on RN
  const arrayBuffer = await fetch(localUri).then((r) => r.arrayBuffer());
  const { error } = await supabase.storage
    .from("progress-photos")
    .upload(storagePath, arrayBuffer, { contentType: "image/jpeg", upsert: true });
  if (error) throw error;
}

// ─── Photo viewer modal ───────────────────────────────────────────────────────

function PhotoViewerModal({
  visible,
  onClose,
  measurement,
}: {
  visible: boolean;
  onClose: () => void;
  measurement: BodyMeasurement | null;
}) {
  const [failedUrls, setFailedUrls] = useState<Set<string>>(new Set());

  const { data: urls, isLoading } = useQuery({
    queryKey: ["measurement-photo-urls", measurement?.id],
    queryFn: async () => {
      if (!measurement) return null;
      const paths = [
        measurement.photo_front_url,
        measurement.photo_side_url,
        measurement.photo_back_url,
      ];
      const results = await Promise.all(
        paths.map(async (p) => {
          if (!p) return null;
          const { data, error } = await supabase.storage
            .from("progress-photos")
            .createSignedUrl(p, 3600);
          if (error) return null;
          return data?.signedUrl ?? null;
        })
      );
      return { front: results[0], side: results[1], back: results[2] };
    },
    enabled: visible && !!measurement,
    staleTime: 3000 * 1000, // 50min (URL expires in 60min)
  });

  // Reset failed URLs when measurement changes
  const prevMeasurementId = React.useRef<string | null>(null);
  if (measurement?.id !== prevMeasurementId.current) {
    prevMeasurementId.current = measurement?.id ?? null;
    if (failedUrls.size > 0) setFailedUrls(new Set());
  }

  const angles = [
    { label: "Frente", url: urls?.front },
    { label: "Lado", url: urls?.side },
    { label: "Costas", url: urls?.back },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-background">
        <View className="px-5 pt-5 pb-4 flex-row items-center justify-between border-b border-surface-border">
          <Text className="text-text-primary text-lg font-bold">
            Fotos de progresso
          </Text>
          <TouchableOpacity onPress={onClose} className="p-1">
            <X color="#606060" size={22} />
          </TouchableOpacity>
        </View>
        {measurement && (
          <Text className="px-5 pt-3 text-text-muted text-sm">
            {new Date(measurement.measured_at).toLocaleDateString("pt-PT", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </Text>
        )}
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#FF5A00" size="large" />
          </View>
        ) : (
          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
          >
            <View className="flex-row gap-3">
              {angles.map(({ label, url }) => (
                <View key={label} className="flex-1 gap-2">
                  <View className="w-full aspect-[3/4] rounded-2xl overflow-hidden bg-surface-elevated border border-surface-border">
                    {url && !failedUrls.has(url) ? (
                      <Image
                        source={{ uri: url }}
                        className="w-full h-full"
                        resizeMode="cover"
                        onError={() =>
                          setFailedUrls((prev) => new Set([...prev, url]))
                        }
                      />
                    ) : (
                      <View className="flex-1 items-center justify-center">
                        <Camera color="#606060" size={20} />
                      </View>
                    )}
                  </View>
                  <Text className="text-text-muted text-xs text-center font-semibold">
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ProgressScreen() {
  const { profile } = useAuth();
  const { isDark } = useTheme();
  const queryClient = useQueryClient();

  // Form state
  const [showModal, setShowModal] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [values, setValues] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<MeasurementPhotos>({
    front: null,
    side: null,
    back: null,
  });
  const [saveError, setSaveError] = useState("");

  // Photo viewer
  const [viewingMeasurement, setViewingMeasurement] =
    useState<BodyMeasurement | null>(null);

  // Edit state
  const [editingMeasurement, setEditingMeasurement] =
    useState<BodyMeasurement | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [editPhotos, setEditPhotos] = useState<MeasurementPhotos>({
    front: null,
    side: null,
    back: null,
  });
  const [editError, setEditError] = useState("");

  // Photo comparison
  const [showComparison, setShowComparison] = useState(false);

  // Chart filters
  const [dateFilter, setDateFilter] = useState<DateFilter>("6m");
  const [activeMetrics, setActiveMetrics] = useState<Set<string>>(
    new Set(["weight_kg"])
  );

  function toggleMetric(key: string) {
    setActiveMetrics((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size > 1) next.delete(key); // keep at least 1
      } else {
        next.add(key);
      }
      return next;
    });
  }

  const { data: measurements, isLoading } = useQuery({
    queryKey: ["my-measurements", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("body_measurements")
        .select("*")
        .eq("client_id", profile!.id)
        .order("measured_at", { ascending: false });
      if (error) throw error;
      return data as BodyMeasurement[];
    },
    enabled: !!profile?.id,
  });

  const saveMeasurement = useMutation({
    mutationFn: async () => {
      if (!photos.front || !photos.side || !photos.back) {
        throw new Error("As 3 fotos são obrigatórias.");
      }

      // Build measurement ID upfront (for storage paths)
      const measurementId = Crypto.randomUUID();

      // Upload 3 photos
      const clientId = profile!.id;
      await Promise.all([
        uploadPhoto(
          photos.front,
          `${clientId}/${measurementId}/front.jpg`
        ),
        uploadPhoto(
          photos.side,
          `${clientId}/${measurementId}/side.jpg`
        ),
        uploadPhoto(
          photos.back,
          `${clientId}/${measurementId}/back.jpg`
        ),
      ]);

      // Build measurement payload
      const payload: Record<string, any> = {
        id: measurementId,
        client_id: clientId,
        measured_at: new Date().toISOString(),
        notes: null,
        photo_front_url: `${clientId}/${measurementId}/front.jpg`,
        photo_side_url: `${clientId}/${measurementId}/side.jpg`,
        photo_back_url: `${clientId}/${measurementId}/back.jpg`,
      };
      FIELDS.forEach((f) => {
        const val = parseFloat(values[f.key] ?? "");
        payload[f.key] = isNaN(val) ? null : val;
      });

      const { error } = await supabase
        .from("body_measurements")
        .insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-measurements"] });
      queryClient.invalidateQueries({ queryKey: ["my-last-measurement"] });
      queryClient.invalidateQueries({ queryKey: ["weight-history-6m"] });
      setValues({});
      setPhotos({ front: null, side: null, back: null });
      setStep(1);
      setSaveError("");
      setShowModal(false);
    },
    onError: (err: any) => {
      setSaveError(err.message ?? "Não foi possível guardar.");
    },
  });

  function handleClose() {
    setShowModal(false);
    setStep(1);
    setValues({});
    setPhotos({ front: null, side: null, back: null });
    setSaveError("");
  }

  const updateMeasurement = useMutation({
    mutationFn: async () => {
      if (!editingMeasurement) return;
      const clientId = profile!.id;
      const mid = editingMeasurement.id;

      // Upload only photos that were selected — keep existing if not replaced
      const photoPayload: Record<string, string | null> = {
        photo_front_url: editingMeasurement.photo_front_url,
        photo_side_url: editingMeasurement.photo_side_url,
        photo_back_url: editingMeasurement.photo_back_url,
      };

      const uploads: Promise<void>[] = [];
      if (editPhotos.front) {
        const path = `${clientId}/${mid}/front.jpg`;
        uploads.push(uploadPhoto(editPhotos.front, path));
        photoPayload.photo_front_url = path;
      }
      if (editPhotos.side) {
        const path = `${clientId}/${mid}/side.jpg`;
        uploads.push(uploadPhoto(editPhotos.side, path));
        photoPayload.photo_side_url = path;
      }
      if (editPhotos.back) {
        const path = `${clientId}/${mid}/back.jpg`;
        uploads.push(uploadPhoto(editPhotos.back, path));
        photoPayload.photo_back_url = path;
      }
      if (uploads.length) await Promise.all(uploads);

      const payload: Record<string, any> = { ...photoPayload };
      FIELDS.forEach((f) => {
        const raw = editValues[f.key] ?? "";
        const val = parseFloat(raw);
        payload[f.key] = raw.trim() === "" ? null : isNaN(val) ? null : val;
      });

      const { error } = await supabase
        .from("body_measurements")
        .update(payload)
        .eq("id", mid);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-measurements"] });
      queryClient.invalidateQueries({ queryKey: ["my-last-measurement"] });
      queryClient.invalidateQueries({ queryKey: ["weight-history-6m"] });
      queryClient.invalidateQueries({ queryKey: ["measurement-photo-urls", editingMeasurement?.id] });
      setEditingMeasurement(null);
      setEditValues({});
      setEditPhotos({ front: null, side: null, back: null });
      setEditError("");
    },
    onError: (err: any) => {
      setEditError(err.message ?? "Não foi possível guardar.");
    },
  });

  function openEdit(m: BodyMeasurement) {
    const initial: Record<string, string> = {};
    FIELDS.forEach((f) => {
      const v = m[f.key];
      initial[f.key] = v != null ? String(v) : "";
    });
    setEditValues(initial);
    setEditPhotos({ front: null, side: null, back: null });
    setEditError("");
    setEditingMeasurement(m);
  }

  const photosComplete =
    photos.front !== null && photos.side !== null && photos.back !== null;

  // Filtered measurements by date
  const filteredMeasurements = useMemo(() => {
    if (!measurements) return [];
    const threshold = getDateThreshold(dateFilter);
    if (!threshold) return measurements;
    return measurements.filter(
      (m) => new Date(m.measured_at) >= threshold
    );
  }, [measurements, dateFilter]);

  // Chart data (chronological, needs ≥2 points)
  const chartMeasurements = useMemo(
    () => [...filteredMeasurements].reverse(),
    [filteredMeasurements]
  );

  const canCompare = useMemo(
    () =>
      (measurements ?? []).filter(
        (m) => m.photo_front_url || m.photo_side_url || m.photo_back_url
      ).length >= 2,
    [measurements]
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-6 pb-4 flex-row items-center justify-between">
        <View>
          <Text className="text-text-primary text-2xl font-bold">Progresso</Text>
          <Text className="text-text-secondary text-sm mt-0.5">
            Evolução das tuas medidas
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          {canCompare && (
            <TouchableOpacity
              onPress={() => setShowComparison(true)}
              className="flex-row items-center gap-1.5 border border-primary px-3.5 py-2.5 rounded-2xl"
            >
              <BarChart2 color="#FF5A00" size={14} />
              <Text className="text-primary font-semibold text-sm">Comparar</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setShowModal(true)}
            className="flex-row items-center gap-2 bg-primary px-4 py-2.5 rounded-2xl"
          >
            <Plus color="#fff" size={16} />
            <Text className="text-white font-semibold text-sm">Nova</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        {/* ── Date filter tabs ──────────────────────────────────── */}
        <View style={{ flexDirection: "row", gap: 6, marginBottom: 14 }}>
          {DATE_FILTERS.map((f) => {
            const active = dateFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setDateFilter(f.key)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 12,
                  backgroundColor: active
                    ? "#FF5A00"
                    : isDark ? "#1A1A1A" : "#F0F0F0",
                }}
              >
                <Text
                  style={{
                    color: active ? "#FFFFFF" : isDark ? "#A0A0A0" : "#666",
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Chart ────────────────────────────────────────────── */}
        {chartMeasurements.length >= 2 && (
          <Card elevated>
            <Text
              style={{
                color: isDark ? "#FFFFFF" : "#111",
                fontSize: 15,
                fontWeight: "800",
                marginBottom: 12,
              }}
            >
              Evolução
            </Text>
            <MetricsChart
              measurements={chartMeasurements}
              activeMetrics={activeMetrics}
              isDark={isDark}
            />

            {/* Metric toggle chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: 14 }}
              contentContainerStyle={{ gap: 6 }}
            >
              {FIELDS.map((f) => {
                const isActive = activeMetrics.has(f.key);
                const color = METRIC_COLORS[f.key] ?? "#888";
                return (
                  <TouchableOpacity
                    key={f.key}
                    onPress={() => toggleMetric(f.key)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: isActive ? color : isDark ? "#333" : "#DDD",
                      backgroundColor: isActive
                        ? `${color}15`
                        : "transparent",
                    }}
                  >
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: isActive ? color : isDark ? "#444" : "#CCC",
                      }}
                    />
                    <Text
                      style={{
                        color: isActive ? color : isDark ? "#666" : "#999",
                        fontSize: 11,
                        fontWeight: "700",
                      }}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Card>
        )}

        {/* ── History ──────────────────────────────────────────── */}
        <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mb-3 mt-5">
          Histórico
        </Text>
        <View className="gap-3 pb-8">
          {isLoading && (
            <View className="items-center py-12">
              <ActivityIndicator color="#FF5A00" size="large" />
            </View>
          )}
          {filteredMeasurements?.map((m) => (
            <Card key={m.id} elevated>
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-text-muted text-xs">
                  {new Date(m.measured_at).toLocaleDateString("pt-PT", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </Text>
                <TouchableOpacity
                  onPress={() => openEdit(m)}
                  className="w-7 h-7 bg-surface-border rounded-lg items-center justify-center"
                >
                  <Pencil color="#A0A0A0" size={13} />
                </TouchableOpacity>
              </View>
              <View className="flex-row flex-wrap gap-x-5 gap-y-2 mb-3">
                {FIELDS.filter((f) => m[f.key] != null).map((f) => (
                  <View key={f.key}>
                    <Text className="text-text-primary font-bold">
                      {m[f.key]} {f.unit}
                    </Text>
                    <Text className="text-text-muted text-xs">{f.label}</Text>
                  </View>
                ))}
              </View>
              {m.photo_front_url && (
                <TouchableOpacity
                  onPress={() => setViewingMeasurement(m)}
                  className="flex-row items-center gap-1.5 mt-1"
                >
                  <Camera color="#FF5A00" size={14} />
                  <Text className="text-primary text-xs font-semibold">
                    Ver fotos de progresso
                  </Text>
                  <ChevronRight color="#FF5A00" size={14} />
                </TouchableOpacity>
              )}
            </Card>
          ))}
          {!isLoading && filteredMeasurements.length === 0 && (
            <View className="items-center py-12 gap-3">
              <Text className="text-text-muted text-center">
                {measurements && measurements.length > 0
                  ? "Sem medições neste período."
                  : "Ainda não tens medições registadas."}
              </Text>
              {(!measurements || measurements.length === 0) && (
                <TouchableOpacity
                  onPress={() => setShowModal(true)}
                  className="bg-primary px-5 py-2.5 rounded-2xl"
                >
                  <Text className="text-white font-semibold text-sm">
                    Registar medições
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* New Measurement Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleClose}
      >
        <View className="flex-1 bg-background">
          {/* Modal Header */}
          <View className="px-5 pt-5 pb-4 flex-row items-center justify-between border-b border-surface-border">
            <View className="flex-1">
              <Text className="text-text-primary text-lg font-bold">
                {step === 1 ? "Novas Medições" : "Fotos de Progresso"}
              </Text>
              <Text className="text-text-muted text-xs">
                Passo {step} de 2
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} className="p-1">
              <X color="#606060" size={22} />
            </TouchableOpacity>
          </View>

          {/* Progress bar */}
          <View className="px-5 pt-3 pb-2">
            <View className="flex-row gap-1">
              <View className="flex-1 h-1 rounded-full bg-primary" />
              <View
                className={`flex-1 h-1 rounded-full ${
                  step === 2 ? "bg-primary" : "bg-surface-elevated"
                }`}
              />
            </View>
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="flex-1"
          >
            <ScrollView
              className="flex-1 px-5"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
              keyboardShouldPersistTaps="handled"
            >
              {step === 1 ? (
                <View className="gap-3">
                  <Text className="text-text-muted text-xs mb-1">
                    {new Date().toLocaleDateString("pt-PT", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                  {FIELDS.map((f) => (
                    <View key={f.key} className="flex-row items-center gap-3">
                      <Text className="text-text-secondary text-sm w-28">
                        {f.label}
                      </Text>
                      <View className="flex-1">
                        <Input
                          placeholder={`0 ${f.unit}`}
                          value={values[f.key] ?? ""}
                          onChangeText={(v) =>
                            setValues((prev) => ({ ...prev, [f.key]: v }))
                          }
                          keyboardType="decimal-pad"
                        />
                      </View>
                      <Text className="text-text-muted text-sm w-6">
                        {f.unit}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <MeasurementPhotoPicker
                  photos={photos}
                  onChange={setPhotos}
                />
              )}
            </ScrollView>
          </KeyboardAvoidingView>

          {/* Footer */}
          <View className="px-5 pb-8 pt-3 border-t border-surface-border gap-3">
            {!!saveError && (
              <View className="bg-error/10 border border-error/30 rounded-2xl px-4 py-3">
                <Text className="text-error text-sm">{saveError}</Text>
              </View>
            )}
            <View className="flex-row gap-3">
              {step === 2 && (
                <TouchableOpacity
                  onPress={() => setStep(1)}
                  className="flex-row items-center gap-1.5 bg-surface-elevated border border-surface-border rounded-2xl px-5 py-3.5"
                >
                  <ChevronLeft color="#A0A0A0" size={18} />
                  <Text className="text-text-secondary font-semibold text-sm">
                    Anterior
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  if (step === 1) {
                    setStep(2);
                  } else {
                    saveMeasurement.mutate();
                  }
                }}
                disabled={
                  saveMeasurement.isPending ||
                  (step === 2 && !photosComplete)
                }
                className={`flex-1 flex-row items-center justify-center gap-2 bg-primary rounded-2xl py-3.5 ${
                  saveMeasurement.isPending || (step === 2 && !photosComplete)
                    ? "opacity-50"
                    : ""
                }`}
              >
                {saveMeasurement.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : step === 1 ? (
                  <>
                    <Text className="text-white font-semibold text-sm">
                      Próximo
                    </Text>
                    <ChevronRight color="#fff" size={18} />
                  </>
                ) : (
                  <>
                    <Check color="#fff" size={18} />
                    <Text className="text-white font-semibold">Guardar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Measurement Modal */}
      <Modal
        visible={editingMeasurement !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditingMeasurement(null)}
      >
        <View className="flex-1 bg-background">
          <View className="px-5 pt-5 pb-4 flex-row items-center justify-between border-b border-surface-border">
            <View className="flex-1">
              <Text className="text-text-primary text-lg font-bold">
                Editar Medições
              </Text>
              {editingMeasurement && (
                <Text className="text-text-muted text-xs">
                  {new Date(editingMeasurement.measured_at).toLocaleDateString(
                    "pt-PT",
                    { day: "2-digit", month: "long", year: "numeric" }
                  )}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setEditingMeasurement(null)}
              className="p-1"
            >
              <X color="#606060" size={22} />
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="flex-1"
          >
            <ScrollView
              className="flex-1 px-5"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
              keyboardShouldPersistTaps="handled"
            >
              {/* Numeric fields */}
              <View className="gap-3">
                {FIELDS.map((f) => (
                  <View key={f.key} className="flex-row items-center gap-3">
                    <Text className="text-text-secondary text-sm w-28">
                      {f.label}
                    </Text>
                    <View className="flex-1">
                      <Input
                        placeholder={`— ${f.unit}`}
                        value={editValues[f.key] ?? ""}
                        onChangeText={(v) =>
                          setEditValues((prev) => ({ ...prev, [f.key]: v }))
                        }
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <Text className="text-text-muted text-sm w-6">
                      {f.unit}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Photo section */}
              <View className="mt-6 mb-2 flex-row items-center gap-2">
                <View className="flex-1 h-px bg-surface-border" />
                <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest">
                  Fotos de Progresso
                </Text>
                <View className="flex-1 h-px bg-surface-border" />
              </View>
              {editingMeasurement &&
                (editingMeasurement.photo_front_url ||
                  editingMeasurement.photo_side_url ||
                  editingMeasurement.photo_back_url) && (
                  <Text className="text-text-muted text-xs text-center mb-3">
                    Seleciona novas fotos para substituir as existentes
                  </Text>
                )}
              <MeasurementPhotoPicker
                photos={editPhotos}
                onChange={setEditPhotos}
              />
            </ScrollView>
          </KeyboardAvoidingView>

          <View className="px-5 pb-8 pt-3 border-t border-surface-border gap-3">
            {!!editError && (
              <View className="bg-error/10 border border-error/30 rounded-2xl px-4 py-3">
                <Text className="text-error text-sm">{editError}</Text>
              </View>
            )}
            <TouchableOpacity
              onPress={() => updateMeasurement.mutate()}
              disabled={updateMeasurement.isPending}
              className={`flex-row items-center justify-center gap-2 bg-primary rounded-2xl py-3.5 ${
                updateMeasurement.isPending ? "opacity-50" : ""
              }`}
            >
              {updateMeasurement.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Check color="#fff" size={18} />
                  <Text className="text-white font-semibold">Guardar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Photo Viewer Modal */}
      <PhotoViewerModal
        visible={viewingMeasurement !== null}
        onClose={() => setViewingMeasurement(null)}
        measurement={viewingMeasurement}
      />

      {/* Photo Comparison Modal */}
      <PhotoComparisonModal
        visible={showComparison}
        onClose={() => setShowComparison(false)}
        measurements={measurements ?? []}
      />
    </SafeAreaView>
  );
}

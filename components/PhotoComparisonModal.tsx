import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from "react-native";
import { Image } from "expo-image";
import { X } from "lucide-react-native";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { BodyMeasurement } from "@/types/database";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const PHOTO_GAP = 10;
const PHOTO_WIDTH = (SCREEN_WIDTH - 40 - PHOTO_GAP) / 2;
const PHOTO_HEIGHT = PHOTO_WIDTH * (4 / 3);

type Angle = "front" | "side" | "back";
const ANGLE_LABELS: { key: Angle; label: string }[] = [
  { key: "front", label: "Frente" },
  { key: "side", label: "Lado" },
  { key: "back", label: "Costas" },
];

const DELTA_FIELDS: { key: keyof BodyMeasurement; label: string; unit: string }[] = [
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

// ─── Date Selector ──────────────────────────────────────────────────────────

function DateSelector({
  label,
  dates,
  selectedId,
  onSelect,
}: {
  label: string;
  dates: { id: string; display: string }[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ color: "#A0A0A0", fontSize: 11, fontWeight: "700", marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>
        {label}
      </Text>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={dates}
        keyExtractor={(d) => d.id}
        contentContainerStyle={{ gap: 6 }}
        renderItem={({ item }) => {
          const active = item.id === selectedId;
          return (
            <TouchableOpacity
              onPress={() => onSelect(item.id)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 10,
                backgroundColor: active ? "#FF5A00" : "#1A1A1A",
                borderWidth: active ? 0 : 1,
                borderColor: "#333",
              }}
            >
              <Text style={{ color: active ? "#FFFFFF" : "#A0A0A0", fontSize: 12, fontWeight: "700" }}>
                {item.display}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

// ─── Angle Tabs ─────────────────────────────────────────────────────────────

function AngleTabs({ angle, onChangeAngle }: { angle: Angle; onChangeAngle: (a: Angle) => void }) {
  return (
    <View style={{ flexDirection: "row", borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: "#333", marginBottom: 14 }}>
      {ANGLE_LABELS.map((a) => {
        const active = angle === a.key;
        return (
          <TouchableOpacity
            key={a.key}
            onPress={() => onChangeAngle(a.key)}
            style={{ flex: 1, paddingVertical: 9, alignItems: "center", backgroundColor: active ? "#FF5A00" : "transparent" }}
          >
            <Text style={{ color: active ? "#FFFFFF" : "#A0A0A0", fontSize: 13, fontWeight: "700" }}>
              {a.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── Single photo cell ───────────────────────────────────────────────────────

function PhotoCell({ url, label, isLoading }: { url: string | null | undefined; label: string; isLoading: boolean }) {
  const [failed, setFailed] = useState(false);

  const prevUrl = React.useRef<string | null | undefined>(undefined);
  if (url !== prevUrl.current) {
    prevUrl.current = url;
    if (failed) setFailed(false);
  }

  return (
    <View style={{ flex: 1, gap: 8, alignItems: "center" }}>
      <View style={{ width: PHOTO_WIDTH, height: PHOTO_HEIGHT, borderRadius: 14, overflow: "hidden", backgroundColor: "#1A1A1A", borderWidth: 1, borderColor: "#252525" }}>
        {isLoading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color="#FF5A00" size="small" />
          </View>
        ) : url && !failed ? (
          <Image
            source={{ uri: url }}
            style={{ width: PHOTO_WIDTH, height: PHOTO_HEIGHT }}
            contentFit="cover"
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Text style={{ color: "#444", fontSize: 28 }}>📷</Text>
            <Text style={{ color: "#606060", fontSize: 12, fontWeight: "600" }}>Sem foto</Text>
          </View>
        )}
      </View>
      <Text style={{ color: "#A0A0A0", fontSize: 11, fontWeight: "700", textAlign: "center" }}>
        {label}
      </Text>
    </View>
  );
}

// ─── Measurement Deltas ─────────────────────────────────────────────────────

function MeasurementDeltas({ before, after }: { before: BodyMeasurement; after: BodyMeasurement }) {
  const deltas = DELTA_FIELDS
    .map((f) => {
      const bv = before[f.key] as number | null;
      const av = after[f.key] as number | null;
      if (bv == null || av == null) return null;
      return { ...f, before: bv, after: av, delta: av - bv };
    })
    .filter(Boolean) as { key: string; label: string; unit: string; before: number; after: number; delta: number }[];

  if (deltas.length === 0) return null;

  return (
    <View style={{ marginTop: 20, gap: 5 }}>
      <Text style={{ color: "#A0A0A0", fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>
        Diferenças
      </Text>
      {deltas.map((d) => {
        const sign = d.delta > 0 ? "+" : "";
        const color = d.delta <= 0 ? "#22C55E" : "#EF4444";
        return (
          <View key={d.key} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10, backgroundColor: "#1A1A1A" }}>
            <Text style={{ color: "#A0A0A0", fontSize: 13, fontWeight: "600", flex: 1 }}>{d.label}</Text>
            <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>
              {d.before} → {d.after} {d.unit}
            </Text>
            <View style={{ width: 68, alignItems: "flex-end" }}>
              <Text style={{ color, fontSize: 13, fontWeight: "700" }}>
                {sign}{d.delta.toFixed(1)} {d.unit}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ─── Main Modal ─────────────────────────────────────────────────────────────

interface PhotoComparisonModalProps {
  visible: boolean;
  onClose: () => void;
  measurements: BodyMeasurement[];
}

export function PhotoComparisonModal({ visible, onClose, measurements }: PhotoComparisonModalProps) {
  const withPhotos = useMemo(() => {
    return [...measurements]
      .filter((m) => m.photo_front_url || m.photo_side_url || m.photo_back_url)
      .sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime());
  }, [measurements]);

  const [beforeId, setBeforeId] = useState<string | undefined>(undefined);
  const [afterId, setAfterId] = useState<string | undefined>(undefined);
  const [angle, setAngle] = useState<Angle>("front");

  React.useEffect(() => {
    if (visible && withPhotos.length >= 2) {
      setBeforeId(withPhotos[0].id);
      setAfterId(withPhotos[withPhotos.length - 1].id);
      setAngle("front");
    }
  }, [visible, withPhotos]);

  const beforeM = useMemo(() => withPhotos.find((m) => m.id === beforeId), [withPhotos, beforeId]);
  const afterM = useMemo(() => withPhotos.find((m) => m.id === afterId), [withPhotos, afterId]);

  const datePills = useMemo(
    () => withPhotos.map((m) => ({
      id: m.id,
      display: new Date(m.measured_at).toLocaleDateString("pt-PT", { day: "numeric", month: "short" }),
    })),
    [withPhotos]
  );

  const { data: urls, isLoading } = useQuery({
    queryKey: ["comparison-photo-urls", beforeId, afterId],
    queryFn: async () => {
      const paths = [
        beforeM?.photo_front_url,
        beforeM?.photo_side_url,
        beforeM?.photo_back_url,
        afterM?.photo_front_url,
        afterM?.photo_side_url,
        afterM?.photo_back_url,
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
      return {
        before: { front: results[0], side: results[1], back: results[2] },
        after: { front: results[3], side: results[4], back: results[5] },
      };
    },
    enabled: visible && !!beforeM && !!afterM,
    staleTime: 3000 * 1000,
  });

  const beforeUrl = urls?.before?.[angle] ?? null;
  const afterUrl = urls?.after?.[angle] ?? null;

  const formatDateShort = (m: BodyMeasurement | undefined) =>
    m
      ? new Date(m.measured_at).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" })
      : "—";

  if (withPhotos.length < 2) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#0F0F0F" }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#252525" }}>
          <Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "800" }}>Comparar Progresso</Text>
          <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
            <X color="#606060" size={22} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Date selectors */}
          <DateSelector label="Antes" dates={datePills} selectedId={beforeId} onSelect={setBeforeId} />
          <DateSelector label="Depois" dates={datePills} selectedId={afterId} onSelect={setAfterId} />

          {/* Angle tabs */}
          <View style={{ marginTop: 6 }}>
            <AngleTabs angle={angle} onChangeAngle={setAngle} />
          </View>

          {/* Side-by-side photos */}
          <View style={{ flexDirection: "row", gap: PHOTO_GAP }}>
            <PhotoCell url={beforeUrl} label={formatDateShort(beforeM)} isLoading={isLoading} />
            <PhotoCell url={afterUrl} label={formatDateShort(afterM)} isLoading={isLoading} />
          </View>

          {/* Measurement deltas */}
          {beforeM && afterM && (
            <MeasurementDeltas before={beforeM} after={afterM} />
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

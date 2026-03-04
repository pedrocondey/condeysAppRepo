import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import * as Crypto from "expo-crypto";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import {
  MeasurementPhotoPicker,
  type MeasurementPhotos,
} from "@/components/MeasurementPhotoPicker";
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  X,
  Plus,
  Check,
  ChevronLeft,
  Edit2,
} from "lucide-react-native";
import type { BodyMeasurement } from "@/types/database";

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

// ─── Upload helper ────────────────────────────────────────────────────────────

async function uploadPhoto(localUri: string, storagePath: string) {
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
    staleTime: 3000 * 1000,
  });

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

// ─── Add/Edit Measurement Modal ───────────────────────────────────────────────

type ModalMode = "add" | "edit";

function MeasurementFormModal({
  visible,
  onClose,
  clientId,
  editing,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  clientId: string;
  editing: BodyMeasurement | null; // null = adding new
  onSaved: () => void;
}) {
  const mode: ModalMode = editing ? "edit" : "add";

  const [step, setStep] = useState<1 | 2>(1);
  const [values, setValues] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<MeasurementPhotos>({
    front: null,
    side: null,
    back: null,
  });
  const [saveError, setSaveError] = useState("");

  // Pre-fill values when editing
  function resetAndPreFill() {
    if (editing) {
      const prefilled: Record<string, string> = {};
      FIELDS.forEach((f) => {
        const v = editing[f.key];
        if (v != null) prefilled[f.key] = String(v);
      });
      setValues(prefilled);
    } else {
      setValues({});
    }
    setPhotos({ front: null, side: null, back: null });
    setStep(1);
    setSaveError("");
  }

  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (mode === "add") {
        if (!photos.front || !photos.side || !photos.back) {
          throw new Error("As 3 fotos são obrigatórias.");
        }
        const measurementId = Crypto.randomUUID();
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
      } else if (editing) {
        // Edit: only update numeric values
        const payload: Record<string, any> = {};
        FIELDS.forEach((f) => {
          const val = parseFloat(values[f.key] ?? "");
          payload[f.key] = isNaN(val) ? null : val;
        });
        const { error } = await supabase
          .from("body_measurements")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-measurements", clientId] });
      queryClient.invalidateQueries({ queryKey: ["last-measurement", clientId] });
      queryClient.invalidateQueries({ queryKey: ["measurements-count", clientId] });
      setSaveError("");
      onSaved();
      handleClose();
    },
    onError: (err: any) => {
      setSaveError(err.message ?? "Erro ao guardar.");
    },
  });

  function handleClose() {
    resetAndPreFill();
    onClose();
  }

  // Reset when modal opens
  const photosComplete =
    photos.front !== null && photos.side !== null && photos.back !== null;

  const isLastStep = mode === "edit" || step === 2;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
      onShow={resetAndPreFill}
    >
      <View className="flex-1 bg-background">
        {/* Header */}
        <View className="px-5 pt-5 pb-4 flex-row items-center justify-between border-b border-surface-border">
          <View className="flex-1">
            <Text className="text-text-primary text-lg font-bold">
              {mode === "add"
                ? step === 1
                  ? "Nova Medição"
                  : "Fotos de Progresso"
                : "Editar Medição"}
            </Text>
            {mode === "add" && (
              <Text className="text-text-muted text-xs">
                Passo {step} de 2
              </Text>
            )}
          </View>
          <TouchableOpacity onPress={handleClose} className="p-1">
            <X color="#606060" size={22} />
          </TouchableOpacity>
        </View>

        {/* Progress bar (add mode only) */}
        {mode === "add" && (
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
        )}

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
            {(mode === "edit" || step === 1) && (
              <View className="gap-3">
                {mode === "edit" && editing && (
                  <Text className="text-text-muted text-xs mb-1">
                    {new Date(editing.measured_at).toLocaleDateString("pt-PT", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                )}
                {mode === "add" && (
                  <Text className="text-text-muted text-xs mb-1">
                    {new Date().toLocaleDateString("pt-PT", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                )}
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
            )}

            {mode === "add" && step === 2 && (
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
            {mode === "add" && step === 2 && (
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
                if (mode === "add" && step === 1) {
                  setStep(2);
                } else {
                  saveMutation.mutate();
                }
              }}
              disabled={
                saveMutation.isPending ||
                (mode === "add" && step === 2 && !photosComplete)
              }
              className={`flex-1 flex-row items-center justify-center gap-2 bg-primary rounded-2xl py-3.5 ${
                saveMutation.isPending ||
                (mode === "add" && step === 2 && !photosComplete)
                  ? "opacity-50"
                  : ""
              }`}
            >
              {saveMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : isLastStep ? (
                <>
                  <Check color="#fff" size={18} />
                  <Text className="text-white font-semibold">Guardar</Text>
                </>
              ) : (
                <>
                  <Text className="text-white font-semibold text-sm">
                    Próximo
                  </Text>
                  <ChevronRight color="#fff" size={18} />
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ClientMeasurementsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [viewingMeasurement, setViewingMeasurement] =
    useState<BodyMeasurement | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMeasurement, setEditingMeasurement] =
    useState<BodyMeasurement | null>(null);

  const { data: measurements, isLoading } = useQuery({
    queryKey: ["client-measurements", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("body_measurements")
        .select("*")
        .eq("client_id", id!)
        .order("measured_at", { ascending: false });
      if (error) throw error;
      return data as BodyMeasurement[];
    },
    enabled: !!id,
  });

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-4 flex-row items-center gap-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-9 h-9 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
        >
          <ArrowLeft color="#fff" size={18} />
        </TouchableOpacity>
        <Text className="text-text-primary text-xl font-bold flex-1">
          Medições do cliente
        </Text>
        <TouchableOpacity
          onPress={() => setShowAddModal(true)}
          className="flex-row items-center gap-2 bg-primary px-4 py-2.5 rounded-2xl"
        >
          <Plus color="#fff" size={16} />
          <Text className="text-white font-semibold text-sm">Nova</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-3 pb-10">
          {isLoading && (
            <View className="items-center py-12">
              <ActivityIndicator color="#FF5A00" size="large" />
            </View>
          )}
          {measurements?.map((m) => (
            <Card key={m.id} elevated>
              {/* Date + edit button */}
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-text-muted text-xs">
                  {new Date(m.measured_at).toLocaleDateString("pt-PT", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </Text>
                <TouchableOpacity
                  onPress={() => setEditingMeasurement(m)}
                  className="flex-row items-center gap-1 bg-surface-elevated border border-surface-border rounded-lg px-2.5 py-1.5"
                >
                  <Edit2 color="#A0A0A0" size={12} />
                  <Text className="text-text-secondary text-xs font-medium">
                    Editar
                  </Text>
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
                  className="flex-row items-center gap-1.5 border-t border-surface-border pt-3 mt-1"
                >
                  <Camera color="#FF5A00" size={14} />
                  <Text className="text-primary text-xs font-semibold flex-1">
                    Ver fotos de progresso
                  </Text>
                  <ChevronRight color="#FF5A00" size={14} />
                </TouchableOpacity>
              )}
            </Card>
          ))}
          {!isLoading && (!measurements || measurements.length === 0) && (
            <View className="items-center py-12 gap-3">
              <Text className="text-text-muted text-center">
                Ainda não há medições para este cliente.
              </Text>
              <TouchableOpacity
                onPress={() => setShowAddModal(true)}
                className="bg-primary px-5 py-2.5 rounded-2xl"
              >
                <Text className="text-white font-semibold text-sm">
                  Adicionar medição
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Photo viewer */}
      <PhotoViewerModal
        visible={viewingMeasurement !== null}
        onClose={() => setViewingMeasurement(null)}
        measurement={viewingMeasurement}
      />

      {/* Add modal */}
      <MeasurementFormModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        clientId={id!}
        editing={null}
        onSaved={() => setShowAddModal(false)}
      />

      {/* Edit modal */}
      <MeasurementFormModal
        visible={editingMeasurement !== null}
        onClose={() => setEditingMeasurement(null)}
        clientId={id!}
        editing={editingMeasurement}
        onSaved={() => setEditingMeasurement(null)}
      />
    </SafeAreaView>
  );
}

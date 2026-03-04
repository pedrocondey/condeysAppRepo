import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Search, X, Check, ChevronRight } from "lucide-react-native";
import { useTheme } from "@/context/ThemeContext";
import { fetchBodyParts, fetchExercisesByBodyPart, capitalise } from "@/lib/exercisedb";
import type { ExerciseDBExercise } from "@/types/exercisedb";

export interface ExercisePickerProps {
  /** IDs already in the plan/day — shown as already added (dimmed, non-selectable) */
  alreadyIds: Set<string>;
  /** Called with all selected exercises when the user taps "Concluir" */
  onConfirm: (exercises: ExerciseDBExercise[]) => void;
  onClose: () => void;
}

const BODYPART_ICONS: Record<string, string> = {
  back: "🔙",
  cardio: "🏃",
  chest: "🫁",
  "lower arms": "💪",
  "lower legs": "🦿",
  neck: "🏋️",
  shoulders: "🏋️",
  "upper arms": "💪",
  "upper legs": "🦵",
  waist: "⚡",
};

function bodyPartIcon(bp: string): string {
  if (!bp || typeof bp !== "string") return "🏋️";
  return BODYPART_ICONS[bp.toLowerCase()] ?? "🏋️";
}

export function ExercisePicker({ alreadyIds, onConfirm, onClose }: ExercisePickerProps) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [selectedBodyPart, setSelectedBodyPart] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selected, setSelected] = useState<Map<string, ExerciseDBExercise>>(new Map());

  const iconColor = isDark ? "#FFFFFF" : "#111111";

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data: bodyParts, isLoading: bpLoading, isError: bpError } = useQuery({
    queryKey: ["exercisedb-bodyparts"],
    queryFn: fetchBodyParts,
    staleTime: 1000 * 60 * 60 * 24, // 24h — cacheia mas refaz se a cache for perdida
  });

  const { data: exercises, isFetching: exFetching, isError: exError } = useQuery({
    queryKey: ["exercisedb-by-bodypart", selectedBodyPart],
    queryFn: () => fetchExercisesByBodyPart(selectedBodyPart!),
    staleTime: 0,
    enabled: !!selectedBodyPart,
  });

  const displayed = (exercises ?? []).filter((ex) => {
    if (!debouncedSearch.trim()) return true;
    const q = debouncedSearch.toLowerCase();
    return (
      ex.name.toLowerCase().includes(q) ||
      ex.targetMuscles.some((m) => m.toLowerCase().includes(q))
    );
  });

  function toggleExercise(ex: ExerciseDBExercise) {
    if (alreadyIds.has(ex.exerciseId)) return;
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(ex.exerciseId)) {
        next.delete(ex.exerciseId);
      } else {
        next.set(ex.exerciseId, ex);
      }
      return next;
    });
  }

  // ── Step 1: Body Part Selection ─────────────────────────────────────────────
  if (!selectedBodyPart) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="px-5 pt-4 pb-3 flex-row items-center gap-3">
          <TouchableOpacity onPress={onClose} className="p-1">
            <ArrowLeft color={iconColor} size={22} />
          </TouchableOpacity>
          <Text className="text-text-primary text-xl font-bold flex-1">
            Adicionar exercício
          </Text>
        </View>

        <Text className="text-text-muted text-sm px-5 mb-4">
          Escolhe um grupo muscular
        </Text>

        {bpLoading && (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#FF5A00" size="large" />
            <Text className="text-text-muted mt-3 text-sm">A carregar...</Text>
          </View>
        )}

        {bpError && (
          <View className="flex-1 items-center justify-center px-8">
            <Text className="text-text-muted text-sm text-center">
              Não foi possível carregar os grupos musculares.{"\n"}Verifica a tua ligação.
            </Text>
          </View>
        )}

        {!bpLoading && !bpError && (
          <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
            <View className="gap-2 pb-10">
              {(bodyParts ?? []).filter((bp): bp is string => typeof bp === "string" && bp.length > 0).map((bp) => (
                <TouchableOpacity
                  key={bp}
                  onPress={() => { setSelectedBodyPart(bp); setSearch(""); }}
                  className="bg-surface-elevated border border-surface-border rounded-2xl px-4 py-4 flex-row items-center gap-3"
                >
                  <View className="w-10 h-10 bg-primary/10 rounded-xl items-center justify-center">
                    <Text style={{ fontSize: 18 }}>{bodyPartIcon(bp)}</Text>
                  </View>
                  <Text className="text-text-primary font-semibold capitalize flex-1">
                    {capitalise(bp)}
                  </Text>
                  <ChevronRight color="#606060" size={16} />
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  // ── Step 2: Exercise Multi-Select ───────────────────────────────────────────
  const hasSelection = selected.size > 0;
  const BUTTON_HEIGHT = 64;

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-3 flex-row items-center gap-3">
        <TouchableOpacity
          onPress={() => { setSelectedBodyPart(null); setSearch(""); setSelected(new Map()); }}
          className="p-1"
        >
          <ArrowLeft color={iconColor} size={22} />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-text-primary text-xl font-bold capitalize">
            {capitalise(selectedBodyPart)}
          </Text>
          {selected.size > 0 && (
            <Text className="text-primary text-xs font-semibold">
              {selected.size} selecionado{selected.size !== 1 ? "s" : ""}
            </Text>
          )}
        </View>
      </View>

      {/* Search */}
      <View className="px-5 mb-3">
        <View className="bg-surface-elevated border border-surface-border rounded-2xl flex-row items-center px-4 gap-3">
          <Search color="#606060" size={18} />
          <TextInput
            className="flex-1 py-3.5 text-text-primary text-base"
            placeholder="Pesquisar exercício..."
            placeholderTextColor="#606060"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <X color="#606060" size={16} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Loading state */}
      {exFetching && !exercises && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#FF5A00" size="large" />
          <Text className="text-text-muted mt-3 text-sm">A carregar exercícios...</Text>
        </View>
      )}

      {/* Error state */}
      {!exFetching && exError && (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-text-muted text-sm text-center">
            Não foi possível carregar os exercícios.{"\n"}Verifica a tua ligação.
          </Text>
        </View>
      )}

      {/* Empty state */}
      {!exFetching && !exError && exercises && displayed.length === 0 && (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-text-muted text-sm text-center">
            {search ? "Nenhum exercício encontrado." : "Sem exercícios para este grupo."}
          </Text>
        </View>
      )}

      {/* Exercise list */}
      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: hasSelection ? BUTTON_HEIGHT + 24 : 16 }}
      >
        <View className="gap-3">
          {displayed.map((ex) => {
            const alreadyAdded = alreadyIds.has(ex.exerciseId);
            const isSelected = selected.has(ex.exerciseId);
            return (
              <TouchableOpacity
                key={ex.exerciseId}
                onPress={() => toggleExercise(ex)}
                disabled={alreadyAdded}
                activeOpacity={0.7}
                style={{
                  backgroundColor: isDark ? "#252525" : "#F5F5F5",
                  borderRadius: 16,
                  padding: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  borderWidth: 1.5,
                  borderColor: alreadyAdded
                    ? isDark ? "#2E2E2E" : "#E0E0E0"
                    : isSelected
                    ? "#FF5A00"
                    : isDark ? "#2E2E2E" : "#E0E0E0",
                  opacity: alreadyAdded ? 0.45 : 1,
                }}
              >
                <Image
                  source={ex.gifUrl}
                  style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: "#1A1A1A" }}
                  contentFit="cover"
                  autoplay
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: isDark ? "#FFFFFF" : "#111111",
                      fontWeight: "600",
                      textTransform: "capitalize",
                      fontSize: 14,
                    }}
                    numberOfLines={2}
                  >
                    {ex.name}
                  </Text>
                  <Text style={{ color: "#888888", fontSize: 11, marginTop: 2 }}>
                    {ex.targetMuscles.map(capitalise).join(", ")}
                  </Text>
                </View>

                {/* Checkbox indicator */}
                {alreadyAdded ? (
                  <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "center" }}>
                    <Check color="#606060" size={16} />
                  </View>
                ) : isSelected ? (
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: "#FF5A00",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Check color="#FFFFFF" size={14} />
                  </View>
                ) : (
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: isDark ? "#2E2E2E" : "#D0D0D0",
                    }}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Floating confirm button */}
      {hasSelection && (
        <View
          style={{
            position: "absolute",
            bottom: insets.bottom + 8,
            left: 16,
            right: 16,
          }}
        >
          <TouchableOpacity
            onPress={() => onConfirm(Array.from(selected.values()))}
            style={{
              backgroundColor: "#FF5A00",
              borderRadius: 16,
              paddingVertical: 16,
              alignItems: "center",
              shadowColor: "#FF5A00",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.35,
              shadowRadius: 8,
              elevation: 6,
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 16 }}>
              Concluir — {selected.size} exercício{selected.size !== 1 ? "s" : ""}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

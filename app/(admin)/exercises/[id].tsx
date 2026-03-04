import { View, Text, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ArrowLeft, Trash2 } from "lucide-react-native";
import type { Exercise } from "@/types/database";

const difficultyVariant: Record<string, "default" | "success" | "warning" | "error"> = {
  beginner: "success",
  intermediate: "warning",
  advanced: "error",
};

const difficultyLabel: Record<string, string> = {
  beginner: "Iniciante",
  intermediate: "Intermédio",
  advanced: "Avançado",
};

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: exercise, isLoading } = useQuery({
    queryKey: ["exercise", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercises")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data as Exercise;
    },
    enabled: !!id,
  });

  const deleteExercise = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("exercises").delete().eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exercises"] });
      router.back();
    },
    onError: (err: any) => {
      Alert.alert("Erro", err.message ?? "Não foi possível eliminar.");
    },
  });

  function confirmDelete() {
    Alert.alert(
      "Eliminar exercício",
      `Tens a certeza que queres eliminar "${exercise?.name}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: () => deleteExercise.mutate(),
        },
      ]
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-2 flex-row items-center justify-between">
        <View className="flex-row items-center gap-3 flex-1">
          <TouchableOpacity onPress={() => router.back()} className="p-1">
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <Text className="text-text-primary text-xl font-bold flex-1" numberOfLines={1}>
            {exercise?.name ?? "Exercício"}
          </Text>
        </View>
        <TouchableOpacity onPress={confirmDelete} className="p-2">
          <Trash2 color="#EF4444" size={20} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <Text className="text-text-muted">A carregar...</Text>
        </View>
      ) : exercise ? (
        <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
          <View className="gap-5 py-4 pb-10">
            {/* Tags */}
            <View className="flex-row gap-2 flex-wrap">
              <Badge
                label={difficultyLabel[exercise.difficulty]}
                variant={difficultyVariant[exercise.difficulty]}
              />
              {exercise.muscle_groups.map((m) => (
                <Badge key={m} label={m} />
              ))}
            </View>

            {exercise.description && (
              <Card elevated>
                <Text className="text-text-secondary text-xs font-semibold uppercase tracking-wider mb-2">
                  Descrição
                </Text>
                <Text className="text-text-primary text-sm leading-5">
                  {exercise.description}
                </Text>
              </Card>
            )}

            {exercise.instructions && (
              <Card elevated>
                <Text className="text-text-secondary text-xs font-semibold uppercase tracking-wider mb-2">
                  Instruções
                </Text>
                <Text className="text-text-primary text-sm leading-5">
                  {exercise.instructions}
                </Text>
              </Card>
            )}

            {exercise.equipment && (
              <Card elevated>
                <Text className="text-text-secondary text-xs font-semibold uppercase tracking-wider mb-2">
                  Equipamento
                </Text>
                <Text className="text-text-primary text-sm">
                  {exercise.equipment}
                </Text>
              </Card>
            )}
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

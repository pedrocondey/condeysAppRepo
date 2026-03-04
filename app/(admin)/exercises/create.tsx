import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react-native";

const MUSCLE_GROUPS = [
  "Peito",
  "Costas",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Abdominais",
  "Quadríceps",
  "Isquiotibiais",
  "Glúteos",
  "Gémeos",
  "Antebraços",
  "Full Body",
];

const DIFFICULTIES = [
  { value: "beginner", label: "Iniciante" },
  { value: "intermediate", label: "Intermédio" },
  { value: "advanced", label: "Avançado" },
];

export default function CreateExerciseScreen() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [equipment, setEquipment] = useState("");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [selectedMuscles, setSelectedMuscles] = useState<string[]>([]);

  const [errors, setErrors] = useState<Record<string, string>>({});

  const createExercise = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("exercises").insert({
        name: name.trim(),
        description: description.trim() || null,
        instructions: instructions.trim() || null,
        equipment: equipment.trim() || null,
        difficulty,
        muscle_groups: selectedMuscles,
        video_url: null,
        image_url: null,
        created_by: profile!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exercises"] });
      router.back();
    },
    onError: (err: any) => {
      Alert.alert("Erro", err.message ?? "Não foi possível criar o exercício.");
    },
  });

  function toggleMuscle(muscle: string) {
    setSelectedMuscles((prev) =>
      prev.includes(muscle) ? prev.filter((m) => m !== muscle) : [...prev, muscle]
    );
  }

  function validate() {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = "O nome é obrigatório.";
    if (selectedMuscles.length === 0)
      newErrors.muscles = "Seleciona pelo menos um grupo muscular.";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit() {
    if (validate()) createExercise.mutate();
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-2 flex-row items-center gap-3">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <ArrowLeft color="#fff" size={22} />
        </TouchableOpacity>
        <Text className="text-text-primary text-xl font-bold">
          Novo Exercício
        </Text>
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-5 py-4 pb-10">
          {/* Name */}
          <Input
            label="Nome do exercício *"
            placeholder="ex: Supino reto com barra"
            value={name}
            onChangeText={setName}
            error={errors.name}
          />

          {/* Description */}
          <Input
            label="Descrição"
            placeholder="Breve descrição do exercício"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />

          {/* Instructions */}
          <Input
            label="Instruções de execução"
            placeholder="Como executar o exercício corretamente..."
            value={instructions}
            onChangeText={setInstructions}
            multiline
            numberOfLines={4}
          />

          {/* Equipment */}
          <Input
            label="Equipamento"
            placeholder="ex: Barra, Halteres, Máquina..."
            value={equipment}
            onChangeText={setEquipment}
          />

          {/* Difficulty */}
          <View className="gap-2">
            <Text className="text-text-secondary text-sm font-medium">
              Dificuldade
            </Text>
            <View className="flex-row gap-2">
              {DIFFICULTIES.map((d) => (
                <TouchableOpacity
                  key={d.value}
                  onPress={() => setDifficulty(d.value as any)}
                  className={`flex-1 py-3 rounded-xl border items-center ${
                    difficulty === d.value
                      ? "bg-primary border-primary"
                      : "bg-surface-elevated border-surface-border"
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      difficulty === d.value ? "text-white" : "text-text-secondary"
                    }`}
                  >
                    {d.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Muscle Groups */}
          <View className="gap-2">
            <Text className="text-text-secondary text-sm font-medium">
              Grupos musculares *
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {MUSCLE_GROUPS.map((muscle) => (
                <TouchableOpacity
                  key={muscle}
                  onPress={() => toggleMuscle(muscle)}
                  className={`px-3.5 py-2 rounded-xl border ${
                    selectedMuscles.includes(muscle)
                      ? "bg-primary/20 border-primary"
                      : "bg-surface-elevated border-surface-border"
                  }`}
                >
                  <Text
                    className={`text-sm font-medium ${
                      selectedMuscles.includes(muscle)
                        ? "text-primary"
                        : "text-text-secondary"
                    }`}
                  >
                    {muscle}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {errors.muscles && (
              <Text className="text-error text-xs">{errors.muscles}</Text>
            )}
          </View>

          <Button
            onPress={handleSubmit}
            loading={createExercise.isPending}
            fullWidth
          >
            Criar Exercício
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { Exercise } from "@/types/database";
import { Plus, Search, ChevronRight } from "lucide-react-native";
import { useState } from "react";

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

export default function ExercisesScreen() {
  const [search, setSearch] = useState("");

  const { data: exercises, isLoading } = useQuery({
    queryKey: ["exercises"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercises")
        .select("*")
        .order("name");
      if (error) throw error;
      return data as Exercise[];
    },
  });

  const filtered = exercises?.filter((ex) =>
    ex.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-6 pb-4 flex-row items-center justify-between">
        <View>
          <Text className="text-text-primary text-2xl font-bold">
            Exercícios
          </Text>
          <Text className="text-text-secondary text-sm mt-0.5">
            {exercises?.length ?? 0} exercícios no backlog
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push("/(admin)/exercises/create")}
          className="w-10 h-10 bg-primary rounded-2xl items-center justify-center"
        >
          <Plus color="#fff" size={20} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View className="px-5 mb-4">
        <View className="bg-surface-elevated border border-surface-border rounded-2xl flex-row items-center px-4 gap-3">
          <Search color="#606060" size={18} />
          <TextInput
            className="flex-1 py-3.5 text-text-primary text-base"
            placeholder="Pesquisar exercícios..."
            placeholderTextColor="#606060"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {/* List */}
      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-3 pb-8">
          {isLoading && (
            <Text className="text-text-muted text-center py-8">
              A carregar...
            </Text>
          )}
          {filtered?.map((exercise) => (
            <TouchableOpacity
              key={exercise.id}
              onPress={() =>
                router.push(`/(admin)/exercises/${exercise.id}`)
              }
            >
              <Card elevated>
                <View className="flex-row items-center gap-3">
                  <View className="flex-1">
                    <Text className="text-text-primary font-semibold">
                      {exercise.name}
                    </Text>
                    <Text className="text-text-muted text-sm mt-0.5" numberOfLines={1}>
                      {exercise.muscle_groups.join(", ")}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Badge
                      label={difficultyLabel[exercise.difficulty]}
                      variant={difficultyVariant[exercise.difficulty]}
                    />
                    <ChevronRight color="#606060" size={16} />
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          ))}
          {!isLoading && filtered?.length === 0 && (
            <View className="items-center py-12">
              <Text className="text-text-muted text-center">
                {search
                  ? "Nenhum exercício encontrado."
                  : "Nenhum exercício no backlog ainda.\nAdiciona o primeiro exercício!"}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

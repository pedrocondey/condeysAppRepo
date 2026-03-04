import { View, Text, ScrollView, TouchableOpacity, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import type { WorkoutPlan } from "@/types/database";
import { ArrowLeft, Search, LayoutTemplate, ChevronRight } from "lucide-react-native";

export default function TemplatesScreen() {
  const { profile } = useAuth();
  const [search, setSearch] = useState("");

  const { data: templates, isLoading } = useQuery({
    queryKey: ["workout-templates", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_plans")
        .select("*")
        .eq("pt_id", profile!.id)
        .eq("is_template", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as WorkoutPlan[];
    },
    enabled: !!profile?.id,
  });

  const filtered = templates?.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-4 flex-row items-center gap-3">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <ArrowLeft color="#fff" size={22} />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-text-primary text-xl font-bold">Templates</Text>
          <Text className="text-text-muted text-xs">
            {isLoading ? "A carregar..." : `${templates?.length ?? 0} template${(templates?.length ?? 0) !== 1 ? "s" : ""}`}
          </Text>
        </View>
      </View>

      {/* Search */}
      <View className="px-5 mb-4">
        <View className="bg-surface-elevated border border-surface-border rounded-2xl flex-row items-center px-4 gap-3">
          <Search color="#606060" size={18} />
          <TextInput
            className="flex-1 py-3.5 text-text-primary text-base"
            placeholder="Pesquisar templates..."
            placeholderTextColor="#606060"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-3 pb-8">
          {isLoading && (
            <Text className="text-text-muted text-center py-8">A carregar...</Text>
          )}
          {filtered?.map((template) => (
            <TouchableOpacity
              key={template.id}
              onPress={() => router.push(`/(pt)/workouts/${template.id}`)}
            >
              <Card elevated>
                <View className="flex-row items-center gap-3">
                  <View className="w-10 h-10 bg-primary/20 rounded-xl items-center justify-center">
                    <LayoutTemplate color="#FF5A00" size={20} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-text-primary font-semibold" numberOfLines={1}>
                      {template.name}
                    </Text>
                    <Text className="text-text-muted text-xs mt-0.5">
                      {template.days_per_week}×/semana
                      {template.end_date ? `  ·  até ${template.end_date}` : ""}
                    </Text>
                  </View>
                  <ChevronRight color="#606060" size={16} />
                </View>
              </Card>
            </TouchableOpacity>
          ))}
          {!isLoading && filtered?.length === 0 && (
            <View className="items-center py-12">
              <Text className="text-text-muted text-center">
                {search
                  ? "Nenhum template encontrado."
                  : "Ainda não criaste nenhum template.\nUsa 'Criar Template' para começar."}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

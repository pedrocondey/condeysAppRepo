import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Card } from "@/components/ui/Card";
import { Dumbbell, ClipboardList, LayoutTemplate, FolderOpen, ChevronRight } from "lucide-react-native";

const ACTIONS = [
  {
    icon: Dumbbell,
    title: "Criar Plano de Treino",
    description: "Compor treino e atribuir a cliente",
    route: "/(pt)/workouts/create" as const,
  },
  {
    icon: ClipboardList,
    title: "Ver Planos de Treino",
    description: "Consultar planos atribuídos por cliente",
    route: "/(pt)/workouts/client-plans" as const,
  },
  {
    icon: LayoutTemplate,
    title: "Criar Template",
    description: "Plano reutilizável sem cliente atribuído",
    route: "/(pt)/workouts/create?template=true" as const,
  },
  {
    icon: FolderOpen,
    title: "Templates de treino",
    description: "Ver e editar templates criados",
    route: "/(pt)/workouts/templates" as const,
  },
] as const;

export default function WorkoutsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-6 pb-4">
        <Text className="text-text-primary text-2xl font-bold">Treinos</Text>
        <Text className="text-text-secondary text-sm mt-0.5">O que queres fazer?</Text>
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-3 pb-8">
          {ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <TouchableOpacity
                key={action.title}
                onPress={() => router.push(action.route)}
              >
                <Card elevated>
                  <View className="flex-row items-center gap-3.5">
                    <View className="w-11 h-11 bg-primary/20 rounded-xl items-center justify-center">
                      <Icon color="#FF5A00" size={22} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-text-primary font-semibold text-[15px]">
                        {action.title}
                      </Text>
                      <Text className="text-text-muted text-xs mt-0.5">
                        {action.description}
                      </Text>
                    </View>
                    <ChevronRight color="#606060" size={18} />
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

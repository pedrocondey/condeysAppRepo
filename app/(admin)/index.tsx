import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { InviteModal } from "@/components/InviteModal";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Users,
  Dumbbell,
  LogOut,
  UserPlus,
  ChevronRight,
  Shield,
  ClipboardList,
} from "lucide-react-native";
import type { UserRole } from "@/types/database";

export default function AdminDashboard() {
  const { profile, signOut } = useAuth();

  // Invite modal state
  const [showInvite, setShowInvite] = useState(false);
  const [inviteDefaultRole, setInviteDefaultRole] = useState<
    UserRole | undefined
  >(undefined);

  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [clientsRes, plansRes, ptsRes] = await Promise.all([
        supabase.from("client_profiles").select("id", { count: "exact" }),
        supabase.from("workout_plans").select("id", { count: "exact" }),
        supabase
          .from("profiles")
          .select("id", { count: "exact" })
          .eq("role", "personal_trainer"),
      ]);
      return {
        clients: clientsRes.count ?? 0,
        plans: plansRes.count ?? 0,
        pts: ptsRes.count ?? 0,
      };
    },
  });

  async function handleSignOut() {
    await signOut();
    router.replace("/(auth)/login");
  }

  function openInvite(role?: UserRole) {
    setInviteDefaultRole(role);
    setShowInvite(true);
  }

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const quickActions = [
    {
      label: "Convidar Cliente",
      description: "Criar convite e atribuir a um PT",
      icon: <UserPlus color="#FF5A00" size={20} />,
      onPress: () => openInvite("client"),
      accent: true,
    },
    {
      label: "Registar Personal Trainer",
      description: "Enviar convite de registo",
      icon: <Shield color="#FF5A00" size={20} />,
      onPress: () => openInvite("personal_trainer"),
      accent: true,
    },
    {
      label: "Criar Plano de Treino",
      description: "Compor treino e atribuir a cliente",
      icon: <Dumbbell color="#A0A0A0" size={20} />,
      onPress: () => router.push("/(pt)/workouts/create"),
      accent: false,
    },
    {
      label: "Gerir Exercícios",
      description: "Backlog de exercícios disponíveis",
      icon: <ClipboardList color="#A0A0A0" size={20} />,
      onPress: () => router.push("/(admin)/exercises"),
      accent: false,
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="pt-4 pb-6 flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <View className="w-11 h-11 bg-primary/15 rounded-full items-center justify-center">
              <Text className="text-primary text-lg font-bold">
                {profile?.full_name?.[0]?.toUpperCase() ?? "A"}
              </Text>
            </View>
            <View>
              <Text className="text-text-muted text-xs">
                {greeting} · Admin
              </Text>
              <Text className="text-text-primary text-lg font-bold">
                {profile?.full_name?.split(" ")[0] ?? "Admin"}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={handleSignOut}
            className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
          >
            <LogOut color="#606060" size={18} />
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View className="flex-row gap-3 mb-8">
          <StatCard
            icon={<Shield color="#FF5A00" size={20} />}
            value={stats?.pts ?? 0}
            label="PTs"
          />
          <StatCard
            icon={<Users color="#FF5A00" size={20} />}
            value={stats?.clients ?? 0}
            label="Clientes"
          />
          <StatCard
            icon={<Dumbbell color="#FF5A00" size={20} />}
            value={stats?.plans ?? 0}
            label="Planos"
          />
        </View>

        {/* Quick Actions */}
        <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mb-3">
          Ações rápidas
        </Text>
        <View className="gap-2.5 pb-8">
          {quickActions.map((action) => (
            <TouchableOpacity key={action.label} onPress={action.onPress}>
              <Card elevated>
                <View className="flex-row items-center gap-3.5">
                  <View
                    className={`w-10 h-10 rounded-xl items-center justify-center ${
                      action.accent
                        ? "bg-primary/10"
                        : "bg-surface-elevated border border-surface-border"
                    }`}
                  >
                    {action.icon}
                  </View>
                  <View className="flex-1">
                    <Text className="text-text-primary font-semibold text-[15px]">
                      {action.label}
                    </Text>
                    <Text className="text-text-muted text-xs mt-0.5">
                      {action.description}
                    </Text>
                  </View>
                  <ChevronRight color="#404040" size={18} />
                </View>
              </Card>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <InviteModal
        visible={showInvite}
        onClose={() => setShowInvite(false)}
        allowRoleSelect={!inviteDefaultRole}
        allowPtSelect
        defaultRole={inviteDefaultRole}
      />
    </SafeAreaView>
  );
}

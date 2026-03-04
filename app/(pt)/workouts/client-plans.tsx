import { View, Text, ScrollView, TouchableOpacity, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import type { ClientProfile, WorkoutPlan } from "@/types/database";
import { ArrowLeft, Search, User, ChevronRight, Calendar } from "lucide-react-native";

export default function ClientPlansScreen() {
  const { profile } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);

  // ─── Clients query ──────────────────────────────────────────────────────────
  const { data: clients, isLoading: clientsLoading } = useQuery({
    queryKey: ["clients", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_profiles")
        .select("*, profile:profiles(*)")
        .eq("pt_id", profile!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ClientProfile[];
    },
    enabled: !!profile?.id,
  });

  // ─── Plans query (only when a client is selected) ──────────────────────────
  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ["workout-plans", profile?.id, selectedClient?.profile_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_plans")
        .select("*")
        .eq("pt_id", profile!.id)
        .eq("client_id", selectedClient!.profile_id)
        .eq("is_template", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as WorkoutPlan[];
    },
    enabled: !!profile?.id && !!selectedClient,
  });

  const filteredClients = clients?.filter((c) => {
    const q = search.toLowerCase();
    return (
      c.profile?.full_name?.toLowerCase().includes(q) ||
      c.profile?.email?.toLowerCase().includes(q)
    );
  });

  // ─── State 2: Plan list for selected client ─────────────────────────────────
  if (selectedClient) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="px-5 pt-4 pb-4 flex-row items-center gap-3">
          <TouchableOpacity onPress={() => setSelectedClient(null)} className="p-1">
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-text-primary text-xl font-bold" numberOfLines={1}>
              {selectedClient.profile?.full_name ?? "Cliente"}
            </Text>
            <Text className="text-text-muted text-xs">
              {plansLoading ? "A carregar..." : `${plans?.length ?? 0} plano${(plans?.length ?? 0) !== 1 ? "s" : ""}`}
            </Text>
          </View>
        </View>

        <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
          <View className="gap-3 pb-8">
            {plansLoading && (
              <Text className="text-text-muted text-center py-8">A carregar...</Text>
            )}
            {plans?.map((plan) => (
              <TouchableOpacity
                key={plan.id}
                onPress={() => router.push(`/(pt)/workouts/${plan.id}`)}
              >
                <Card elevated>
                  <View className="flex-row items-center gap-3">
                    <View className="w-10 h-10 bg-primary/20 rounded-xl items-center justify-center">
                      <Calendar color="#FF5A00" size={20} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-text-primary font-semibold" numberOfLines={1}>
                        {plan.name}
                      </Text>
                      <Text className="text-text-muted text-xs mt-0.5">
                        {plan.start_date}
                        {plan.end_date ? ` → ${plan.end_date}` : " → sem fim definido"}
                        {"  ·  "}{plan.days_per_week}×/sem
                      </Text>
                    </View>
                    <ChevronRight color="#606060" size={16} />
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
            {!plansLoading && plans?.length === 0 && (
              <View className="items-center py-12">
                <Text className="text-text-muted text-center">
                  Este cliente ainda não tem planos de treino.
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── State 1: Client selector ───────────────────────────────────────────────
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-4 pb-4 flex-row items-center gap-3">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <ArrowLeft color="#fff" size={22} />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-text-primary text-xl font-bold">Planos de Treino</Text>
          <Text className="text-text-muted text-xs">Seleciona um cliente</Text>
        </View>
      </View>

      {/* Search */}
      <View className="px-5 mb-4">
        <View className="bg-surface-elevated border border-surface-border rounded-2xl flex-row items-center px-4 gap-3">
          <Search color="#606060" size={18} />
          <TextInput
            className="flex-1 py-3.5 text-text-primary text-base"
            placeholder="Pesquisar cliente..."
            placeholderTextColor="#606060"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-3 pb-8">
          {clientsLoading && (
            <Text className="text-text-muted text-center py-8">A carregar...</Text>
          )}
          {filteredClients?.map((c) => (
            <TouchableOpacity key={c.id} onPress={() => setSelectedClient(c)}>
              <Card elevated>
                <View className="flex-row items-center gap-3">
                  <View className="w-10 h-10 bg-surface-border rounded-full items-center justify-center">
                    <User color="#606060" size={18} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-text-primary font-semibold">
                      {c.profile?.full_name ?? "—"}
                    </Text>
                    <Text className="text-text-muted text-xs">{c.profile?.email}</Text>
                  </View>
                  <ChevronRight color="#606060" size={16} />
                </View>
              </Card>
            </TouchableOpacity>
          ))}
          {!clientsLoading && filteredClients?.length === 0 && (
            <View className="items-center py-12">
              <Text className="text-text-muted text-center">
                {search ? "Nenhum cliente encontrado." : "Ainda não tens clientes registados."}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

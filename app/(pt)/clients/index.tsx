import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import { InviteModal } from "@/components/InviteModal";
import { Search, UserPlus, ChevronRight } from "lucide-react-native";

export default function ClientsScreen() {
  const { profile } = useAuth();
  const [search, setSearch] = useState("");
  const [showInvite, setShowInvite] = useState(false);

  const { data: clients, isLoading } = useQuery({
    queryKey: ["clients", profile?.id],
    queryFn: async () => {
      // Disambiguate the join — client_profiles has two FKs to profiles
      const { data, error } = await supabase
        .from("client_profiles")
        .select("*, profile:profiles!client_profiles_profile_id_fkey(*)")
        .eq("pt_id", profile!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!profile?.id,
  });

  const filtered = (clients ?? []).filter(
    (c: any) =>
      c.profile?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      c.profile?.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-6 pb-4 flex-row items-center justify-between">
        <View>
          <Text className="text-text-primary text-2xl font-bold">Clientes</Text>
          <Text className="text-text-muted text-sm mt-0.5">
            {isLoading ? "A carregar..." : `${clients?.length ?? 0} clientes`}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setShowInvite(true)}
          className="flex-row items-center gap-2 bg-primary px-4 py-2.5 rounded-2xl"
        >
          <UserPlus color="#fff" size={16} />
          <Text className="text-white font-semibold text-sm">Convidar</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View className="px-5 mb-4">
        <View className="bg-surface-elevated border border-surface-border rounded-2xl flex-row items-center px-4 gap-3">
          <Search color="#606060" size={18} />
          <TextInput
            className="flex-1 py-3.5 text-text-primary text-base"
            placeholder="Pesquisar por nome ou email..."
            placeholderTextColor="#606060"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {/* List */}
      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-2.5 pb-8">
          {isLoading && (
            <View className="items-center py-12">
              <ActivityIndicator color="#FF5A00" size="large" />
            </View>
          )}

          {!isLoading && filtered.length === 0 && (
            <View className="items-center py-16 gap-4">
              <View className="w-16 h-16 bg-surface-elevated border border-surface-border rounded-2xl items-center justify-center">
                <UserPlus color="#606060" size={28} />
              </View>
              <Text className="text-text-primary font-semibold text-lg">
                {search ? "Nenhum resultado" : "Sem clientes ainda"}
              </Text>
              <Text className="text-text-muted text-sm text-center max-w-[260px]">
                {search
                  ? "Tenta pesquisar com outro nome ou email."
                  : "Convida o teu primeiro cliente para começar."}
              </Text>
              {!search && (
                <TouchableOpacity
                  onPress={() => setShowInvite(true)}
                  className="bg-primary px-6 py-3 rounded-2xl mt-1"
                >
                  <Text className="text-white font-semibold">
                    Convidar cliente
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {filtered.map((client: any) => {
            const name = client.profile?.full_name;
            const email = client.profile?.email;
            const initial = name?.[0]?.toUpperCase() ?? "?";

            return (
              <TouchableOpacity
                key={client.id}
                onPress={() =>
                  router.push(`/(pt)/clients/${client.profile_id}`)
                }
              >
                <Card elevated>
                  <View className="flex-row items-center gap-3.5">
                    {/* Avatar */}
                    <View className="w-11 h-11 bg-primary/10 rounded-full items-center justify-center">
                      <Text className="text-primary font-bold text-base">
                        {initial}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-text-primary font-semibold text-[15px]">
                        {name ?? "—"}
                      </Text>
                      <Text className="text-text-muted text-xs mt-0.5">
                        {email}
                      </Text>
                    </View>
                    <ChevronRight color="#404040" size={16} />
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <InviteModal
        visible={showInvite}
        onClose={() => setShowInvite(false)}
        defaultPtId={profile?.id}
        defaultRole="client"
      />
    </SafeAreaView>
  );
}

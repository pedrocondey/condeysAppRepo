import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState, useCallback } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/Card";
import { InviteModal } from "@/components/InviteModal";
import { SessionFormSheet } from "@/components/SessionFormSheet";
import { usePTSessionsToday, usePTNextSession } from "@/hooks/useSessions";
import { useUnreadCount } from "@/hooks/useClientFiles";
import { useTheme } from "@/context/ThemeContext";
import {
  Users,
  Dumbbell,
  Bell,
  UserPlus,
  ChevronRight,
  Clock,
  User,
  CreditCard,
  Calendar,
  CalendarPlus,
} from "lucide-react-native";

export default function PTDashboard() {
  const { profile } = useAuth();
  const { isDark } = useTheme();
  const queryClient = useQueryClient();
  const [showInvite, setShowInvite] = useState(false);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { data: todayStats } = usePTSessionsToday(profile?.id);
  const { data: nextSession } = usePTNextSession(profile?.id);
  const { data: unreadCount } = useUnreadCount(profile?.id, "pt");
  const { data: clientsCount } = useQuery({
    queryKey: ["clients-count", profile?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from("client_profiles")
        .select("id", { count: "exact", head: true })
        .eq("pt_id", profile!.id);
      return count ?? 0;
    },
    enabled: !!profile?.id,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["pt-sessions-today"] }),
      queryClient.invalidateQueries({ queryKey: ["pt-next-session"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications", "count"] }),
    ]);
    setRefreshing(false);
  }, [queryClient]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FF5A00"
            colors={["#FF5A00"]}
          />
        }
      >
        {/* Header */}
        <View className="pt-4 pb-6 flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <Text style={{ fontWeight: "900", fontSize: 20, letterSpacing: 1.5, color: isDark ? "#FFFFFF" : "#000000" }}>
              CONDEYS
            </Text>
            <View style={{ width: 1, height: 20, backgroundColor: isDark ? "#2E2E2E" : "#E0E0E0" }} />
            <View>
              <Text className="text-text-muted text-xs">{greeting}</Text>
              <Text className="text-text-primary text-base font-bold">
                {profile?.full_name?.split(" ")[0] ?? "PT"}
              </Text>
            </View>
          </View>
          {/* Notifications bell */}
          <TouchableOpacity
            onPress={() => router.push("/(pt)/notifications")}
            className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
          >
            <Bell color={isDark ? "#606060" : "#888888"} size={18} />
            {(unreadCount ?? 0) > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: 6,
                  right: 6,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: "#FF5A00",
                }}
              />
            )}
          </TouchableOpacity>
        </View>

        {/* Today's Overview */}
        <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mb-3">
          Hoje
        </Text>
        <Card elevated>
          <View className="flex-row py-1">
            {/* Sessions */}
            <View className="flex-1 items-center gap-1 px-1">
              <View className="flex-row items-center gap-1.5">
                <Calendar color="#FF5A00" size={13} />
                <Text className="text-text-primary text-[22px] font-bold leading-tight">
                  {todayStats?.total ?? 0}
                </Text>
              </View>
              <Text
                style={{ color: "#FF5A00", fontSize: 10, fontWeight: "600" }}
              >
                {todayStats?.completed ?? 0} concluída{(todayStats?.completed ?? 0) !== 1 ? "s" : ""}
              </Text>
              <Text className="text-text-muted text-[10px] text-center mt-0.5">
                Sessões{"\n"}presenciais
              </Text>
            </View>

            <View className="w-px bg-surface-border mx-2" />

            {/* Clients */}
            <View className="flex-1 items-center gap-1 px-1">
              <Text className="text-text-primary text-[22px] font-bold leading-tight">
                {clientsCount ?? 0}
              </Text>
              <Text className="text-text-muted text-[10px] text-center mt-1">
                Clientes{"\n"}ativos
              </Text>
            </View>

            <View className="w-px bg-surface-border mx-2" />

            {/* Progress reviews */}
            <View className="flex-1 items-center gap-1 px-1">
              <Text className="text-text-primary text-[22px] font-bold leading-tight">
                2
              </Text>
              <Text className="text-text-muted text-[10px] text-center mt-1">
                Revisões de{"\n"}progresso
              </Text>
            </View>
          </View>
        </Card>

        {/* Next Session */}
        <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mt-6 mb-3">
          Próxima Sessão
        </Text>
        {nextSession ? (
          <Card elevated>
            <View className="flex-row items-center gap-4">
              <View className="w-14 h-14 bg-primary/15 rounded-2xl items-center justify-center">
                <Text className="text-primary text-xl font-bold">
                  {(nextSession.client?.full_name ?? nextSession.client?.email ?? "?").charAt(0).toUpperCase()}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-text-primary font-bold text-base">
                  {nextSession.client?.full_name ?? nextSession.client?.email ?? "Cliente"}
                </Text>
                <View className="flex-row items-center gap-1.5 mt-1">
                  <Clock color="#606060" size={12} />
                  <Text className="text-text-muted text-sm">
                    {new Date(nextSession.scheduled_at).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}
                    {" · "}
                    {nextSession.type === "evaluation" ? "Avaliação" : "Treino"}
                  </Text>
                </View>
                <Text className="text-text-muted text-xs mt-0.5">
                  {new Date(nextSession.scheduled_at).toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" })}
                </Text>
              </View>
              <View style={{
                backgroundColor: nextSession.type === "evaluation" ? "rgba(99,102,241,0.1)" : "rgba(255,90,0,0.1)",
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}>
                <Text style={{ color: nextSession.type === "evaluation" ? "#818CF8" : "#FF5A00", fontSize: 11, fontWeight: "600" }}>
                  {nextSession.type === "evaluation" ? "Avaliação" : "Treino"}
                </Text>
              </View>
            </View>
          </Card>
        ) : (
          <Card elevated>
            <View className="flex-row items-center gap-4 py-1">
              <View className="w-14 h-14 bg-surface-elevated rounded-2xl items-center justify-center">
                <User color="#404040" size={24} />
              </View>
              <View className="flex-1">
                <Text className="text-text-muted text-sm">Sem sessões agendadas</Text>
                <TouchableOpacity
                  onPress={() => setShowSessionForm(true)}
                  className="mt-1.5"
                >
                  <Text className="text-primary text-xs font-semibold">+ Agendar sessão</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        )}

        {/* Quick Actions */}
        <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mt-6 mb-3">
          Ações rápidas
        </Text>
        <View className="gap-2.5 pb-8">
          {/* Schedule session */}
          <TouchableOpacity onPress={() => setShowSessionForm(true)}>
            <Card elevated>
              <View className="flex-row items-center gap-3.5">
                <View className="w-10 h-10 bg-primary/10 rounded-xl items-center justify-center">
                  <CalendarPlus color="#FF5A00" size={20} />
                </View>
                <View className="flex-1">
                  <Text className="text-text-primary font-semibold text-[15px]">
                    Agendar Sessão
                  </Text>
                  <Text className="text-text-muted text-xs mt-0.5">
                    Marcar treino ou avaliação presencial
                  </Text>
                </View>
                <ChevronRight color="#404040" size={18} />
              </View>
            </Card>
          </TouchableOpacity>

          {/* Invite client */}
          <TouchableOpacity onPress={() => setShowInvite(true)}>
            <Card elevated>
              <View className="flex-row items-center gap-3.5">
                <View className="w-10 h-10 bg-primary/10 rounded-xl items-center justify-center">
                  <UserPlus color="#FF5A00" size={20} />
                </View>
                <View className="flex-1">
                  <Text className="text-text-primary font-semibold text-[15px]">
                    Convidar Cliente
                  </Text>
                  <Text className="text-text-muted text-xs mt-0.5">
                    Enviar link de registo
                  </Text>
                </View>
                <ChevronRight color="#404040" size={18} />
              </View>
            </Card>
          </TouchableOpacity>

          {/* View clients */}
          <TouchableOpacity onPress={() => router.push("/(pt)/clients")}>
            <Card elevated>
              <View className="flex-row items-center gap-3.5">
                <View className="w-10 h-10 bg-primary/10 rounded-xl items-center justify-center">
                  <Users color="#FF5A00" size={20} />
                </View>
                <View className="flex-1">
                  <Text className="text-text-primary font-semibold text-[15px]">
                    Ver Clientes
                  </Text>
                  <Text className="text-text-muted text-xs mt-0.5">
                    Gerir clientes e progresso
                  </Text>
                </View>
                <ChevronRight color="#404040" size={18} />
              </View>
            </Card>
          </TouchableOpacity>

          {/* Create plan */}
          <TouchableOpacity onPress={() => router.push("/(pt)/workouts/create")}>
            <Card elevated>
              <View className="flex-row items-center gap-3.5">
                <View className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center">
                  <Dumbbell color="#A0A0A0" size={20} />
                </View>
                <View className="flex-1">
                  <Text className="text-text-primary font-semibold text-[15px]">
                    Criar Plano de Treino
                  </Text>
                  <Text className="text-text-muted text-xs mt-0.5">
                    Compor treino e atribuir a cliente
                  </Text>
                </View>
                <ChevronRight color="#404040" size={18} />
              </View>
            </Card>
          </TouchableOpacity>

          {/* Register payment — placeholder */}
          <View className="opacity-50">
            <Card elevated>
              <View className="flex-row items-center gap-3.5">
                <View className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center">
                  <CreditCard color="#606060" size={20} />
                </View>
                <View className="flex-1">
                  <Text className="text-text-muted font-semibold text-[15px]">
                    Registar Pagamento
                  </Text>
                  <Text className="text-text-muted text-xs mt-0.5">
                    Lançar pagamento de sessão
                  </Text>
                </View>
                <View className="bg-surface-elevated border border-surface-border rounded-lg px-2 py-1">
                  <Text className="text-text-muted text-xs">Em breve</Text>
                </View>
              </View>
            </Card>
          </View>
        </View>
      </ScrollView>

      <InviteModal
        visible={showInvite}
        onClose={() => setShowInvite(false)}
        defaultPtId={profile?.id}
        defaultRole="client"
      />

      {profile?.id && (
        <SessionFormSheet
          visible={showSessionForm}
          onClose={() => setShowSessionForm(false)}
          ptId={profile.id}
        />
      )}
    </SafeAreaView>
  );
}

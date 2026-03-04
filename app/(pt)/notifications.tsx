import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Bell, FileText } from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import { usePTNotifications, timeAgo } from "@/hooks/useNotifications";

export default function PTNotificationsScreen() {
  const { profile } = useAuth();
  const { data: notifications, isLoading } = usePTNotifications(profile?.id);

  const unreadCount = (notifications ?? []).filter((n) => !n.read_at).length;

  function handlePress(notif: (typeof notifications)[number]) {
    // Navigate to the client's page — the file badge will be visible there
    router.push(`/(pt)/clients/${notif.client_id}` as any);
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-6 pb-4">
        <Text className="text-text-primary text-2xl font-bold">Notificações</Text>
        {unreadCount > 0 && (
          <Text className="text-text-muted text-sm mt-1">
            {unreadCount} não lida{unreadCount !== 1 ? "s" : ""}
          </Text>
        )}
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        {isLoading && (
          <Text className="text-text-muted text-center py-10">A carregar...</Text>
        )}

        {!isLoading && (!notifications || notifications.length === 0) && (
          <View className="items-center justify-center py-20 gap-4">
            <View className="w-16 h-16 bg-surface rounded-2xl items-center justify-center">
              <Bell color="#606060" size={28} />
            </View>
            <Text className="text-text-muted text-base text-center">
              Sem notificações.{"\n"}Os ficheiros dos clientes aparecerão aqui.
            </Text>
          </View>
        )}

        <View className="gap-2 pb-8">
          {(notifications ?? []).map((notif) => {
            const isUnread = !notif.read_at;
            const clientName =
              (notif.client as any)?.full_name ??
              (notif.client as any)?.email ??
              "Cliente";
            const initial = clientName.charAt(0).toUpperCase();

            return (
              <TouchableOpacity
                key={notif.id}
                onPress={() => handlePress(notif)}
                className={`rounded-2xl overflow-hidden ${isUnread ? "bg-surface border border-primary/20" : "bg-surface/60"}`}
              >
                <View className="flex-row items-center gap-3 p-4">
                  {/* Avatar */}
                  <View
                    className={`w-10 h-10 rounded-full items-center justify-center ${
                      isUnread ? "bg-primary/20" : "bg-surface-elevated"
                    }`}
                  >
                    <Text
                      className={`font-bold text-base ${
                        isUnread ? "text-primary" : "text-text-muted"
                      }`}
                    >
                      {initial}
                    </Text>
                  </View>

                  {/* Content */}
                  <View className="flex-1">
                    <View className="flex-row items-center justify-between">
                      <Text
                        className={`font-semibold text-sm ${
                          isUnread ? "text-text-primary" : "text-text-secondary"
                        }`}
                        numberOfLines={1}
                      >
                        {clientName}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1.5 mt-0.5">
                      <FileText color="#606060" size={11} />
                      <Text
                        className="text-text-muted text-xs flex-1"
                        numberOfLines={1}
                      >
                        {notif.filename}
                      </Text>
                    </View>
                    <Text className="text-text-muted text-xs mt-0.5">
                      {timeAgo(notif.created_at)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

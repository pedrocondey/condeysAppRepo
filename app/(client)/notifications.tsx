import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Bell, FileText, CalendarDays, Clock, Timer, X } from "lucide-react-native";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useClientNotifications, timeAgo } from "@/hooks/useNotifications";
import { useMarkFileRead } from "@/hooks/useClientFiles";
import { FileViewerModal } from "@/components/FileViewerModal";
import type { ClientFile } from "@/types/database";
import {
  useClientSessionNotifications,
  useMarkSessionRead,
} from "@/hooks/useSessions";
import type { ClientNotification } from "@/hooks/useNotifications";
import type { ClientSessionNotification } from "@/hooks/useSessions";

// ─── Merged notification list ─────────────────────────────────────────────────

type FileItem = { kind: "file"; data: ClientNotification };
type SessionItem = { kind: "session"; data: ClientSessionNotification };
type NotifItem = FileItem | SessionItem;

function mergeAndSort(
  files: ClientNotification[] | undefined,
  sessions: ClientSessionNotification[] | undefined
): NotifItem[] {
  const result: NotifItem[] = [
    ...(files ?? []).map((f): FileItem => ({ kind: "file", data: f })),
    ...(sessions ?? []).map((s): SessionItem => ({ kind: "session", data: s })),
  ];
  result.sort(
    (a, b) =>
      new Date(b.data.created_at).getTime() - new Date(a.data.created_at).getTime()
  );
  return result;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ClientNotificationsScreen() {
  const { profile } = useAuth();
  const [viewingFile, setViewingFile] = useState<ClientFile | null>(null);

  const { data: notifications, isLoading: loadingFiles } = useClientNotifications(profile?.id);
  const { data: sessions, isLoading: loadingSessions } = useClientSessionNotifications(profile?.id);
  const markFileRead = useMarkFileRead();
  const markSessionRead = useMarkSessionRead();

  const isLoading = loadingFiles || loadingSessions;

  const combined = mergeAndSort(notifications, sessions);

  const unreadCount =
    (notifications ?? []).filter((n) => !n.read_at).length +
    (sessions ?? []).filter((s) => !s.client_read_at).length;

  function handleFilePress(notif: ClientNotification) {
    if (!notif.read_at) markFileRead.mutate(notif.id);
    setViewingFile(notif);
  }

  function handleSessionPress(session: ClientSessionNotification) {
    if (!session.client_read_at) markSessionRead.mutate(session.id);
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

        {!isLoading && combined.length === 0 && (
          <View className="items-center justify-center py-20 gap-4">
            <View className="w-16 h-16 bg-surface rounded-2xl items-center justify-center">
              <Bell color="#606060" size={28} />
            </View>
            <Text className="text-text-muted text-base text-center">
              Sem notificações.{"\n"}Sessões e ficheiros do teu PT aparecerão aqui.
            </Text>
          </View>
        )}

        <View className="gap-2 pb-8">
          {combined.map((item) => {
            if (item.kind === "file") {
              const notif = item.data;
              const isUnread = !notif.read_at;
              const uploaderName = (notif.uploader as any)?.full_name ?? "Personal Trainer";

              return (
                <TouchableOpacity
                  key={`file-${notif.id}`}
                  onPress={() => handleFilePress(notif)}
                  className={`rounded-2xl overflow-hidden ${isUnread ? "bg-surface border border-primary/20" : "bg-surface/60"}`}
                >
                  <View className="flex-row items-center gap-3 p-4">
                    {/* Avatar */}
                    <View className={`w-10 h-10 rounded-full items-center justify-center ${isUnread ? "bg-primary/20" : "bg-surface-elevated"}`}>
                      <Text className={`font-bold text-base ${isUnread ? "text-primary" : "text-text-muted"}`}>
                        {uploaderName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    {/* Content */}
                    <View className="flex-1">
                      <Text
                        className={`font-semibold text-sm ${isUnread ? "text-text-primary" : "text-text-secondary"}`}
                        numberOfLines={1}
                      >
                        {uploaderName}
                      </Text>
                      <View className="flex-row items-center gap-1.5 mt-0.5">
                        <FileText color="#606060" size={11} />
                        <Text className="text-text-muted text-xs flex-1" numberOfLines={1}>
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
            }

            // ── Session item ──────────────────────────────────────────────
            const session = item.data;
            const isUnread = !session.client_read_at;
            const ptName = (session.pt as any)?.full_name ?? "Personal Trainer";
            const isEval = session.type === "evaluation";
            const isCancelled = session.status === "cancelled";
            const scheduledDate = new Date(session.scheduled_at);
            const dateStr = scheduledDate.toLocaleDateString("pt-PT", {
              weekday: "short", day: "numeric", month: "short",
            });
            const timeStr = scheduledDate.toLocaleTimeString("pt-PT", {
              hour: "2-digit", minute: "2-digit",
            });

            return (
              <TouchableOpacity
                key={`session-${session.id}`}
                onPress={() => handleSessionPress(session)}
                activeOpacity={isUnread ? 0.7 : 1}
                className={`rounded-2xl overflow-hidden ${
                  isCancelled
                    ? isUnread ? "bg-surface border border-red-500/20" : "bg-surface/60"
                    : isUnread ? "bg-surface border border-primary/20" : "bg-surface/60"
                }`}
              >
                <View className="flex-row items-center gap-3 p-4">
                  {/* Icon avatar */}
                  <View
                    style={{
                      width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
                      backgroundColor: isCancelled
                        ? "rgba(239,68,68,0.12)"
                        : isUnread ? "rgba(255,90,0,0.2)" : "#252525",
                    }}
                  >
                    {isCancelled ? (
                      <X color="#EF4444" size={18} />
                    ) : (
                      <CalendarDays color={isUnread ? "#FF5A00" : "#606060"} size={18} />
                    )}
                  </View>

                  {/* Content */}
                  <View className="flex-1">
                    <View className="flex-row items-center justify-between">
                      <Text
                        className={`font-semibold text-sm ${isUnread ? "text-text-primary" : "text-text-secondary"}`}
                        numberOfLines={1}
                      >
                        {ptName}
                      </Text>
                      {isCancelled ? (
                        <View style={{ backgroundColor: "rgba(239,68,68,0.12)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ color: "#EF4444", fontSize: 10, fontWeight: "700" }}>Cancelada</Text>
                        </View>
                      ) : (
                        <View
                          style={{
                            backgroundColor: isEval ? "rgba(99,102,241,0.12)" : "rgba(255,90,0,0.12)",
                            borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2,
                          }}
                        >
                          <Text style={{ color: isEval ? "#818CF8" : "#FF5A00", fontSize: 10, fontWeight: "700" }}>
                            {isEval ? "Avaliação" : "Treino"}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Date + time */}
                    <View className="flex-row items-center gap-3 mt-0.5">
                      <View className="flex-row items-center gap-1">
                        <Clock color="#606060" size={10} />
                        <Text
                          className="text-text-muted text-xs capitalize"
                          style={isCancelled ? { textDecorationLine: "line-through" } : undefined}
                        >
                          {dateStr} · {timeStr}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1">
                        <Timer color="#606060" size={10} />
                        <Text className="text-text-muted text-xs">{session.duration_minutes} min</Text>
                      </View>
                    </View>

                    {/* Cancellation reason */}
                    {isCancelled && session.cancellation_reason ? (
                      <Text style={{ color: "#EF4444", fontSize: 12, marginTop: 4 }} numberOfLines={2}>
                        Motivo: {session.cancellation_reason}
                      </Text>
                    ) : null}

                    {!isCancelled && session.notes ? (
                      <Text className="text-text-muted text-xs mt-0.5" numberOfLines={1}>
                        {session.notes}
                      </Text>
                    ) : null}

                    <Text className="text-text-muted text-xs mt-0.5">
                      {timeAgo(session.updated_at)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <FileViewerModal
        file={viewingFile}
        onClose={() => setViewingFile(null)}
      />
    </SafeAreaView>
  );
}

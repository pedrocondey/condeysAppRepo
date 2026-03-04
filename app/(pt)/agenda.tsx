import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  Pressable,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Timer,
  CalendarPlus,
  Check,
  X,
} from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import {
  usePTSessionsByDate,
  usePTSessionDates,
  useUpdateSessionStatus,
  useCompleteAllForDay,
} from "@/hooks/useSessions";
import { SessionFormSheet } from "@/components/SessionFormSheet";
import type { SessionWithClient } from "@/hooks/useSessions";

// ─── Constants ────────────────────────────────────────────────────────────────

const WEEK_DAYS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

const MONTHS_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return toDateKey(a) === toDateKey(b);
}

function buildCalendarGrid(year: number, month: number): (number | null)[][] {
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

// ─── Session Card ─────────────────────────────────────────────────────────────

function SessionCard({
  session,
  onComplete,
  onCancel,
}: {
  session: SessionWithClient;
  onComplete: () => void;
  onCancel: () => void;
}) {
  const time = new Date(session.scheduled_at).toLocaleTimeString("pt-PT", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const clientName = session.client?.full_name ?? session.client?.email ?? "Cliente";
  const initial = clientName.charAt(0).toUpperCase();
  const isEval = session.type === "evaluation";
  const isCompleted = session.status === "completed";

  return (
    <View style={{
      backgroundColor: "#1A1A1A",
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: isCompleted ? "rgba(34,197,94,0.2)" : "#2E2E2E",
      opacity: isCompleted ? 0.75 : 1,
    }}>
      {/* Main row */}
      <View style={{
        padding: 16,
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
      }}>
        {/* Avatar */}
        <View style={{
          width: 44, height: 44, borderRadius: 22,
          backgroundColor: isCompleted
            ? "rgba(34,197,94,0.12)"
            : isEval ? "rgba(99,102,241,0.15)" : "rgba(255,90,0,0.15)",
          alignItems: "center", justifyContent: "center",
        }}>
          {isCompleted ? (
            <Check color="#22C55E" size={20} />
          ) : (
            <Text style={{ color: isEval ? "#818CF8" : "#FF5A00", fontWeight: "700", fontSize: 17 }}>
              {initial}
            </Text>
          )}
        </View>

        {/* Info */}
        <View style={{ flex: 1 }}>
          <Text style={{
            color: isCompleted ? "#A0A0A0" : "#FFFFFF",
            fontWeight: "700", fontSize: 15,
            textDecorationLine: isCompleted ? "line-through" : "none",
          }}>
            {clientName}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Clock color="#606060" size={12} />
              <Text style={{ color: "#A0A0A0", fontSize: 12 }}>{time}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Timer color="#606060" size={12} />
              <Text style={{ color: "#A0A0A0", fontSize: 12 }}>{session.duration_minutes} min</Text>
            </View>
          </View>
          {session.notes ? (
            <Text style={{ color: "#606060", fontSize: 12, marginTop: 4 }} numberOfLines={1}>
              {session.notes}
            </Text>
          ) : null}
        </View>

        {/* Type badge */}
        {isCompleted ? (
          <View style={{ backgroundColor: "rgba(34,197,94,0.1)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
            <Text style={{ color: "#22C55E", fontSize: 11, fontWeight: "600" }}>Concluída</Text>
          </View>
        ) : (
          <View style={{
            backgroundColor: isEval ? "rgba(99,102,241,0.1)" : "rgba(255,90,0,0.1)",
            borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
          }}>
            <Text style={{ color: isEval ? "#818CF8" : "#FF5A00", fontSize: 11, fontWeight: "600" }}>
              {isEval ? "Avaliação" : "Treino"}
            </Text>
          </View>
        )}
      </View>

      {/* Action buttons — only for pending sessions */}
      {session.status === "pending" && (
        <View style={{
          flexDirection: "row",
          borderTopWidth: 1,
          borderTopColor: "#252525",
        }}>
          <TouchableOpacity
            onPress={onComplete}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 10,
            }}
          >
            <Check color="#22C55E" size={14} />
            <Text style={{ color: "#22C55E", fontSize: 13, fontWeight: "600" }}>Concluir</Text>
          </TouchableOpacity>

          <View style={{ width: 1, backgroundColor: "#252525" }} />

          <TouchableOpacity
            onPress={onCancel}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 10,
            }}
          >
            <X color="#EF4444" size={14} />
            <Text style={{ color: "#EF4444", fontSize: 13, fontWeight: "600" }}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgendaScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [cancellingSession, setCancellingSession] = useState<SessionWithClient | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  // ── Derived ────────────────────────────────────────────────────────────────

  const isToday = isSameDay(selectedDate, today);
  const tomorrow = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return d;
  }, [today]);
  const isTomorrow = isSameDay(selectedDate, tomorrow);

  const selectedKey = toDateKey(selectedDate);

  const monthStart = useMemo(
    () => new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).toISOString(),
    [calendarMonth]
  );
  const monthEnd = useMemo(() => {
    const d = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0);
    d.setHours(23, 59, 59, 999);
    return d.toISOString();
  }, [calendarMonth]);

  // ── Data ───────────────────────────────────────────────────────────────────

  const { data: sessions, isLoading: loadingSessions } = usePTSessionsByDate(
    profile?.id,
    selectedKey
  );

  const { data: sessionDates = [] } = usePTSessionDates(
    profile?.id,
    monthStart,
    monthEnd
  );

  const updateStatus = useUpdateSessionStatus();
  const completeAll = useCompleteAllForDay();

  // ── Derived counts ─────────────────────────────────────────────────────────

  const pendingSessions = sessions?.filter((s) => s.status === "pending") ?? [];

  // ── Handlers ───────────────────────────────────────────────────────────────

  function handleComplete(session: SessionWithClient) {
    updateStatus.mutate({ sessionId: session.id, status: "completed" });
  }

  function handleCancel(session: SessionWithClient) {
    setCancelReason("");
    setCancellingSession(session);
  }

  function confirmCancel() {
    if (!cancellingSession || cancelReason.trim().length === 0) return;
    updateStatus.mutate(
      { sessionId: cancellingSession.id, status: "cancelled", cancellationReason: cancelReason.trim() },
      {
        onSuccess: () => {
          setCancellingSession(null);
          setCancelReason("");
        },
      }
    );
  }

  function handleCompleteAll() {
    if (!profile?.id) return;
    Alert.alert(
      "Concluir todas",
      `Marcar todas as ${pendingSessions.length} sessões pendentes como concluídas?`,
      [
        { text: "Não", style: "cancel" },
        {
          text: "Confirmar",
          onPress: () => completeAll.mutate({ ptId: profile.id, dateISO: selectedKey }),
        },
      ]
    );
  }

  // ── Calendar ───────────────────────────────────────────────────────────────

  const calendarRows = useMemo(
    () => buildCalendarGrid(calendarMonth.getFullYear(), calendarMonth.getMonth()),
    [calendarMonth]
  );

  function selectDay(day: number) {
    const d = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
    d.setHours(0, 0, 0, 0);
    setSelectedDate(d);
    setCalendarVisible(false);
  }

  function jumpToToday() {
    setSelectedDate(new Date(today));
    setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setCalendarVisible(false);
  }

  function jumpToTomorrow() {
    setSelectedDate(new Date(tomorrow));
    setCalendarMonth(new Date(tomorrow.getFullYear(), tomorrow.getMonth(), 1));
    setCalendarVisible(false);
  }

  const headerLabel = isToday ? "Hoje" : isTomorrow ? "Amanhã"
    : selectedDate.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long" });

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* ── Header ── */}
      <View className="px-5 pt-6 pb-4 flex-row items-start justify-between">
        <View className="flex-1 pr-4">
          <Text className="text-text-primary text-2xl font-bold capitalize">{headerLabel}</Text>
          <Text className="text-text-muted text-sm mt-0.5 capitalize">
            {selectedDate.toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" })}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity
            onPress={() => setShowSessionForm(true)}
            className="w-10 h-10 bg-primary/10 border border-primary/20 rounded-xl items-center justify-center"
          >
            <CalendarPlus color="#FF5A00" size={18} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setCalendarVisible(true)}
            className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
          >
            <CalendarDays color="#A0A0A0" size={18} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Day content ── */}
      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        {loadingSessions ? (
          <View className="items-center py-20">
            <Text className="text-text-muted">A carregar...</Text>
          </View>
        ) : !sessions || sessions.length === 0 ? (
          <View className="items-center justify-center py-28 gap-5">
            <View className="w-20 h-20 bg-surface rounded-full items-center justify-center">
              <CheckCircle2 color="#404040" size={38} strokeWidth={1.5} />
            </View>
            <View className="items-center gap-2">
              <Text className="text-text-primary text-lg font-semibold">Tudo em ordem.</Text>
              <Text className="text-text-muted text-base text-center leading-relaxed">
                {isToday
                  ? "Não há sessões agendadas para hoje."
                  : `Não há sessões agendadas para ${selectedDate.toLocaleDateString("pt-PT", { day: "numeric", month: "long" })}.`}
              </Text>
              <TouchableOpacity
                onPress={() => setShowSessionForm(true)}
                className="mt-2 bg-primary/10 border border-primary/20 rounded-2xl px-5 py-2.5"
              >
                <Text className="text-primary font-semibold text-sm">Agendar sessão</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ gap: 10, paddingBottom: 32 }}>
            {/* Stats row */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest">
                {sessions.length} sessão{sessions.length !== 1 ? "ões" : ""} · {sessions.filter(s => s.status === "completed").length} concluída{sessions.filter(s => s.status === "completed").length !== 1 ? "s" : ""}
              </Text>
              {pendingSessions.length > 1 && (
                <TouchableOpacity
                  onPress={handleCompleteAll}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: "rgba(34,197,94,0.1)",
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                  }}
                >
                  <Check color="#22C55E" size={12} />
                  <Text style={{ color: "#22C55E", fontSize: 12, fontWeight: "600" }}>Concluir todas</Text>
                </TouchableOpacity>
              )}
            </View>

            {sessions.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                onComplete={() => handleComplete(session)}
                onCancel={() => handleCancel(session)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* ── Session Form ── */}
      {profile?.id && (
        <SessionFormSheet
          visible={showSessionForm}
          onClose={() => setShowSessionForm(false)}
          ptId={profile.id}
        />
      )}

      {/* ── Cancel reason Modal ── */}
      <Modal
        visible={!!cancellingSession}
        animationType="fade"
        transparent
        onRequestClose={() => setCancellingSession(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <Pressable
            style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", paddingHorizontal: 20 }}
            onPress={() => setCancellingSession(null)}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View style={{ backgroundColor: "#1A1A1A", borderRadius: 20, padding: 24, borderWidth: 1, borderColor: "#2E2E2E" }}>
                {/* Header */}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(239,68,68,0.15)", alignItems: "center", justifyContent: "center" }}>
                    <X color="#EF4444" size={16} />
                  </View>
                  <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 16 }}>Cancelar sessão</Text>
                </View>
                <Text style={{ color: "#A0A0A0", fontSize: 13, marginBottom: 16 }}>
                  {cancellingSession?.client?.full_name ?? "Cliente"} · {cancellingSession ? new Date(cancellingSession.scheduled_at).toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" }) : ""}
                </Text>

                {/* Reason input */}
                <Text style={{ color: "#A0A0A0", fontSize: 12, fontWeight: "600", marginBottom: 8 }}>
                  Motivo do cancelamento *
                </Text>
                <TextInput
                  value={cancelReason}
                  onChangeText={setCancelReason}
                  placeholder="Ex: Imprevisto pessoal, reagendamento..."
                  placeholderTextColor="#404040"
                  multiline
                  numberOfLines={3}
                  style={{
                    backgroundColor: "#252525",
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: cancelReason.trim().length > 0 ? "#3E3E3E" : "#2E2E2E",
                    color: "#FFFFFF",
                    fontSize: 14,
                    padding: 12,
                    minHeight: 80,
                    textAlignVertical: "top",
                  }}
                />

                {/* Buttons */}
                <View style={{ flexDirection: "row", gap: 10, marginTop: 20 }}>
                  <TouchableOpacity
                    onPress={() => setCancellingSession(null)}
                    style={{ flex: 1, backgroundColor: "#252525", borderRadius: 12, paddingVertical: 13, alignItems: "center" }}
                  >
                    <Text style={{ color: "#A0A0A0", fontWeight: "600", fontSize: 14 }}>Voltar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={confirmCancel}
                    disabled={cancelReason.trim().length === 0}
                    style={{
                      flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: "center",
                      backgroundColor: cancelReason.trim().length > 0 ? "#EF4444" : "#2A1515",
                    }}
                  >
                    <Text style={{ color: cancelReason.trim().length > 0 ? "#FFFFFF" : "#604040", fontWeight: "700", fontSize: 14 }}>
                      Confirmar
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Calendar Modal ── */}
      <Modal
        visible={calendarVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCalendarVisible(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }}
          onPress={() => setCalendarVisible(false)}
        >
          <Pressable style={{ marginTop: "auto" }} onPress={(e) => e.stopPropagation()}>
            <View style={{
              backgroundColor: "#1A1A1A",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingBottom: insets.bottom + 16,
            }}>
              <View className="items-center pt-3 pb-2">
                <View style={{ width: 40, height: 4, backgroundColor: "#2E2E2E", borderRadius: 2 }} />
              </View>

              {/* Hoje / Amanhã */}
              <View className="flex-row justify-between px-6 py-3">
                <TouchableOpacity onPress={jumpToToday}>
                  <Text className="text-primary font-semibold text-base">Hoje</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={jumpToTomorrow}>
                  <Text className="text-primary font-semibold text-base">Amanhã</Text>
                </TouchableOpacity>
              </View>

              <View style={{ height: 1, backgroundColor: "#2E2E2E", marginHorizontal: 20 }} />

              {/* Month navigation */}
              <View className="flex-row items-center justify-between px-6 py-4">
                <Text className="text-text-primary text-lg font-bold">
                  {MONTHS_PT[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                </Text>
                <View style={{ flexDirection: "row", gap: 4 }}>
                  <TouchableOpacity
                    onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                    style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#252525", borderRadius: 10 }}
                  >
                    <ChevronLeft color="#A0A0A0" size={18} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                    style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#252525", borderRadius: 10 }}
                  >
                    <ChevronRight color="#A0A0A0" size={18} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Week headers */}
              <View className="flex-row px-4 mb-1">
                {WEEK_DAYS.map((d) => (
                  <View key={d} className="flex-1 items-center py-1">
                    <Text style={{ color: "#606060", fontSize: 11, fontWeight: "600" }}>{d}</Text>
                  </View>
                ))}
              </View>

              {/* Day grid */}
              <View className="px-4 pb-2">
                {calendarRows.map((row, ri) => (
                  <View key={ri} className="flex-row">
                    {row.map((day, ci) => {
                      if (!day) return <View key={ci} className="flex-1 py-1" />;
                      const cellDate = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
                      cellDate.setHours(0, 0, 0, 0);
                      const isSelected = isSameDay(cellDate, selectedDate);
                      const isCurrentDay = isSameDay(cellDate, today);
                      const hasSession = sessionDates.includes(toDateKey(cellDate));
                      return (
                        <TouchableOpacity
                          key={ci}
                          onPress={() => selectDay(day)}
                          className="flex-1 items-center py-1"
                          activeOpacity={0.7}
                        >
                          <View style={[
                            { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
                            isSelected && { backgroundColor: "#FF5A00" },
                          ]}>
                            <Text style={{
                              fontSize: 16, fontWeight: "600",
                              color: isSelected ? "#FFFFFF" : isCurrentDay ? "#FF5A00" : "#FFFFFF",
                            }}>
                              {day}
                            </Text>
                          </View>
                          <View style={{
                            width: 5, height: 5, marginTop: 2, borderRadius: 2.5,
                            backgroundColor: hasSession
                              ? (isSelected ? "#FFFFFF" : "#FF5A00")
                              : "transparent",
                          }} />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { useMemo, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  Clock,
  Timer,
  User,
  FileText,
  Check,
} from "lucide-react-native";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useCreateSession } from "@/hooks/useSessions";

// ─── Calendar helpers (self-contained to avoid circular imports) ──────────────

const WEEK_DAYS_CAL = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MONTHS_PT_CAL = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function buildGrid(year: number, month: number): (number | null)[][] {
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

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function sameDay(a: Date, b: Date) {
  return dateKey(a) === dateKey(b);
}

// ─── Types ────────────────────────────────────────────────────────────────────

type Step = "form" | "pick-client" | "pick-date";

interface Props {
  visible: boolean;
  onClose: () => void;
  ptId: string;
}

// ─── Field helpers ────────────────────────────────────────────────────────────

function FieldLabel({ label, required }: { label: string; required?: boolean }) {
  return (
    <Text style={{ color: "#606060", fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>
      {label}{required ? " *" : ""}
    </Text>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

const SHEET_HEIGHT = Dimensions.get("window").height * 0.88;

export function SessionFormSheet({ visible, onClose, ptId }: Props) {
  const insets = useSafeAreaInsets();
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);

  // ── Form state ──────────────────────────────────────────────────────────────
  const [step, setStep] = useState<Step>("form");
  const [type, setType] = useState<"training" | "evaluation">("training");
  const [clientId, setClientId] = useState("");
  const [clientName, setClientName] = useState("");
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [hour, setHour] = useState("09");
  const [minute, setMinute] = useState("00");
  const [duration, setDuration] = useState("60");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ client?: string; duration?: string; submit?: string }>({});
  const [done, setDone] = useState(false);

  // ── Queries ─────────────────────────────────────────────────────────────────
  const { data: clients, isLoading: loadingClients } = useQuery({
    queryKey: ["pt-clients-form", ptId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_profiles")
        .select("profile_id, profile:profiles!client_profiles_profile_id_fkey(id, full_name, email)")
        .eq("pt_id", ptId);
      if (error) throw error;
      return (data ?? []) as Array<{
        profile_id: string;
        profile: { id: string; full_name: string | null; email: string } | null;
      }>;
    },
    enabled: !!ptId && visible,
  });

  const createSession = useCreateSession();

  // ── Calendar ─────────────────────────────────────────────────────────────────
  const calendarRows = useMemo(
    () => buildGrid(calendarMonth.getFullYear(), calendarMonth.getMonth()),
    [calendarMonth]
  );

  // ── Actions ──────────────────────────────────────────────────────────────────
  function resetAndClose() {
    setStep("form");
    setType("training");
    setClientId(""); setClientName("");
    const d = new Date(); d.setHours(0, 0, 0, 0);
    setSelectedDate(d);
    setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setHour("09"); setMinute("00"); setDuration("60"); setNotes("");
    setErrors({}); setDone(false);
    onClose();
  }

  function openDatePicker() {
    setCalendarMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    setStep("pick-date");
  }

  function pickDate(day: number) {
    const d = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
    d.setHours(0, 0, 0, 0);
    setSelectedDate(d);
    setStep("form");
  }

  function pickClient(id: string, name: string) {
    setClientId(id);
    setClientName(name);
    setErrors((e) => ({ ...e, client: undefined }));
    setStep("form");
  }

  async function handleSubmit() {
    const newErrors: typeof errors = {};
    if (!clientId) newErrors.client = "Seleciona um cliente.";
    const dur = parseInt(duration, 10);
    if (!duration || isNaN(dur) || dur <= 0) newErrors.duration = "Duração inválida.";
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});

    const h = Math.max(0, Math.min(23, parseInt(hour, 10) || 0));
    const m = Math.max(0, Math.min(59, parseInt(minute, 10) || 0));
    const scheduledAt = new Date(selectedDate);
    scheduledAt.setHours(h, m, 0, 0);

    try {
      await createSession.mutateAsync({
        ptId, clientId, type,
        scheduledAt: scheduledAt.toISOString(),
        durationMinutes: dur,
        notes: notes.trim() || undefined,
      });
      setDone(true);
      setTimeout(resetAndClose, 1400);
    } catch (e: any) {
      setErrors({ submit: e.message ?? "Erro ao agendar sessão." });
    }
  }

  // ── Formatted values ─────────────────────────────────────────────────────────
  const formattedDate = selectedDate.toLocaleDateString("pt-PT", {
    day: "numeric", month: "long", year: "numeric",
  });

  // ── Shared shell ─────────────────────────────────────────────────────────────
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={resetAndClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <View style={{
            backgroundColor: "#1A1A1A",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            height: SHEET_HEIGHT,
            paddingBottom: insets.bottom + 12,
            borderTopWidth: 1,
            borderColor: "#2E2E2E",
          }}>

            {/* ── Handle ── */}
            <View style={{ alignItems: "center", paddingTop: 12, paddingBottom: 4 }}>
              <View style={{ width: 40, height: 4, backgroundColor: "#2E2E2E", borderRadius: 2 }} />
            </View>

            {/* ── Header ── */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14 }}>
              {step !== "form" ? (
                <TouchableOpacity onPress={() => setStep("form")} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <ChevronLeft color="#A0A0A0" size={20} />
                  <Text style={{ color: "#A0A0A0", fontSize: 14 }}>Voltar</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ width: 60 }} />
              )}
              <Text style={{ color: "#FFFFFF", fontSize: 17, fontWeight: "700" }}>
                {step === "form" ? "Agendar Sessão" : step === "pick-client" ? "Selecionar Cliente" : "Selecionar Data"}
              </Text>
              <TouchableOpacity onPress={resetAndClose} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
                <X color="#606060" size={20} />
              </TouchableOpacity>
            </View>

            {/* ════════ SUCCESS STATE ════════ */}
            {done && (
              <View style={{ alignItems: "center", paddingVertical: 40, gap: 12 }}>
                <View style={{ width: 64, height: 64, backgroundColor: "rgba(34,197,94,0.1)", borderRadius: 20, alignItems: "center", justifyContent: "center" }}>
                  <Check color="#22C55E" size={32} />
                </View>
                <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "600" }}>Sessão agendada!</Text>
              </View>
            )}

            {/* ════════ MAIN FORM ════════ */}
            {!done && step === "form" && (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

                {/* Type selector */}
                <View>
                  <FieldLabel label="Tipo de Sessão" required />
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    {(["training", "evaluation"] as const).map((t) => {
                      const active = type === t;
                      return (
                        <TouchableOpacity
                          key={t}
                          onPress={() => setType(t)}
                          style={{
                            flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: "center",
                            backgroundColor: active ? "#FF5A00" : "#252525",
                            borderWidth: 1,
                            borderColor: active ? "#FF5A00" : "#2E2E2E",
                          }}
                        >
                          <Text style={{ color: active ? "#FFFFFF" : "#A0A0A0", fontWeight: "600", fontSize: 14 }}>
                            {t === "training" ? "Treino" : "Avaliação"}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Client picker */}
                <View>
                  <FieldLabel label="Cliente" required />
                  <TouchableOpacity
                    onPress={() => setStep("pick-client")}
                    style={{
                      flexDirection: "row", alignItems: "center", gap: 12,
                      backgroundColor: "#252525", borderRadius: 14, padding: 14,
                      borderWidth: 1, borderColor: errors.client ? "#EF4444" : "#2E2E2E",
                    }}
                  >
                    <User color={clientId ? "#FF5A00" : "#606060"} size={18} />
                    <Text style={{ flex: 1, color: clientId ? "#FFFFFF" : "#606060", fontSize: 15 }}>
                      {clientId ? clientName : "Selecionar cliente"}
                    </Text>
                    <ChevronDown color="#606060" size={16} />
                  </TouchableOpacity>
                  {errors.client && <Text style={{ color: "#EF4444", fontSize: 12, marginTop: 4 }}>{errors.client}</Text>}
                </View>

                {/* Date picker */}
                <View>
                  <FieldLabel label="Data" required />
                  <TouchableOpacity
                    onPress={openDatePicker}
                    style={{
                      flexDirection: "row", alignItems: "center", gap: 12,
                      backgroundColor: "#252525", borderRadius: 14, padding: 14,
                      borderWidth: 1, borderColor: "#2E2E2E",
                    }}
                  >
                    <Calendar color="#FF5A00" size={18} />
                    <Text style={{ flex: 1, color: "#FFFFFF", fontSize: 15, textTransform: "capitalize" }}>
                      {formattedDate}
                    </Text>
                    <ChevronDown color="#606060" size={16} />
                  </TouchableOpacity>
                </View>

                {/* Time */}
                <View>
                  <FieldLabel label="Hora" required />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Clock color="#FF5A00" size={18} />
                    </View>
                    <TextInput
                      value={hour}
                      onChangeText={(v) => setHour(v.replace(/[^0-9]/g, "").slice(0, 2))}
                      keyboardType="number-pad"
                      maxLength={2}
                      placeholder="09"
                      placeholderTextColor="#606060"
                      style={{
                        width: 60, backgroundColor: "#252525", borderWidth: 1, borderColor: "#2E2E2E",
                        borderRadius: 12, padding: 12, color: "#FFFFFF", fontSize: 18, fontWeight: "600",
                        textAlign: "center",
                      }}
                    />
                    <Text style={{ color: "#606060", fontSize: 22, fontWeight: "300" }}>:</Text>
                    <TextInput
                      value={minute}
                      onChangeText={(v) => setMinute(v.replace(/[^0-9]/g, "").slice(0, 2))}
                      keyboardType="number-pad"
                      maxLength={2}
                      placeholder="00"
                      placeholderTextColor="#606060"
                      style={{
                        width: 60, backgroundColor: "#252525", borderWidth: 1, borderColor: "#2E2E2E",
                        borderRadius: 12, padding: 12, color: "#FFFFFF", fontSize: 18, fontWeight: "600",
                        textAlign: "center",
                      }}
                    />
                  </View>
                </View>

                {/* Duration */}
                <View>
                  <FieldLabel label="Duração" required />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Timer color="#FF5A00" size={18} />
                    <TextInput
                      value={duration}
                      onChangeText={(v) => { setDuration(v.replace(/[^0-9]/g, "")); setErrors((e) => ({ ...e, duration: undefined })); }}
                      keyboardType="number-pad"
                      placeholder="60"
                      placeholderTextColor="#606060"
                      style={{
                        width: 80, backgroundColor: "#252525", borderWidth: 1,
                        borderColor: errors.duration ? "#EF4444" : "#2E2E2E",
                        borderRadius: 12, padding: 12, color: "#FFFFFF", fontSize: 16, fontWeight: "600",
                        textAlign: "center",
                      }}
                    />
                    <Text style={{ color: "#A0A0A0", fontSize: 14 }}>minutos</Text>
                  </View>
                  {errors.duration && <Text style={{ color: "#EF4444", fontSize: 12, marginTop: 4 }}>{errors.duration}</Text>}
                </View>

                {/* Notes */}
                <View>
                  <FieldLabel label="Notas (opcional)" />
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                    <FileText color="#606060" size={18} style={{ marginTop: 14 }} />
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Informações adicionais sobre a sessão..."
                      placeholderTextColor="#606060"
                      multiline
                      numberOfLines={3}
                      style={{
                        flex: 1, backgroundColor: "#252525", borderWidth: 1, borderColor: "#2E2E2E",
                        borderRadius: 14, padding: 14, color: "#FFFFFF", fontSize: 14,
                        minHeight: 80, textAlignVertical: "top",
                      }}
                    />
                  </View>
                </View>

                {/* Submit error */}
                {errors.submit && (
                  <View style={{ backgroundColor: "rgba(239,68,68,0.1)", borderWidth: 1, borderColor: "rgba(239,68,68,0.3)", borderRadius: 14, padding: 14 }}>
                    <Text style={{ color: "#EF4444", fontSize: 13 }}>{errors.submit}</Text>
                  </View>
                )}

                {/* Submit button */}
                <TouchableOpacity
                  onPress={handleSubmit}
                  disabled={createSession.isPending}
                  style={{
                    backgroundColor: createSession.isPending ? "#7A2C00" : "#FF5A00",
                    borderRadius: 16, paddingVertical: 16,
                    alignItems: "center", justifyContent: "center",
                    flexDirection: "row", gap: 8, marginTop: 4,
                  }}
                >
                  {createSession.isPending ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 16 }}>
                      Agendar Sessão
                    </Text>
                  )}
                </TouchableOpacity>

                <View style={{ height: 8 }} />
              </ScrollView>
            )}

            {/* ════════ CLIENT PICKER ════════ */}
            {!done && step === "pick-client" && (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}>
                {loadingClients && (
                  <View style={{ padding: 40, alignItems: "center" }}>
                    <ActivityIndicator color="#FF5A00" />
                  </View>
                )}
                {!loadingClients && (!clients || clients.length === 0) && (
                  <View style={{ padding: 40, alignItems: "center" }}>
                    <Text style={{ color: "#606060", textAlign: "center" }}>Nenhum cliente encontrado.</Text>
                  </View>
                )}
                <View style={{ gap: 8 }}>
                  {(clients ?? []).map((c) => {
                    const name = c.profile?.full_name ?? c.profile?.email ?? "—";
                    const email = c.profile?.email ?? "";
                    const isSelected = c.profile_id === clientId;
                    return (
                      <TouchableOpacity
                        key={c.profile_id}
                        onPress={() => pickClient(c.profile_id, name)}
                        style={{
                          flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
                          backgroundColor: isSelected ? "rgba(255,90,0,0.08)" : "#252525",
                          borderRadius: 14, borderWidth: 1,
                          borderColor: isSelected ? "rgba(255,90,0,0.3)" : "#2E2E2E",
                        }}
                      >
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: isSelected ? "rgba(255,90,0,0.15)" : "#333", alignItems: "center", justifyContent: "center" }}>
                          <Text style={{ color: isSelected ? "#FF5A00" : "#A0A0A0", fontWeight: "700", fontSize: 16 }}>
                            {name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: "#FFFFFF", fontWeight: "600", fontSize: 15 }}>{name}</Text>
                          {email && <Text style={{ color: "#606060", fontSize: 12, marginTop: 1 }}>{email}</Text>}
                        </View>
                        {isSelected && <Check color="#FF5A00" size={18} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            {/* ════════ DATE PICKER ════════ */}
            {!done && step === "pick-date" && (
              <View style={{ flex: 1, paddingBottom: 8 }}>
                {/* Month navigation */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 12 }}>
                  <Text style={{ color: "#FFFFFF", fontSize: 17, fontWeight: "700" }}>
                    {MONTHS_PT_CAL[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                      style={{ width: 36, height: 36, backgroundColor: "#252525", borderRadius: 10, alignItems: "center", justifyContent: "center" }}
                    >
                      <ChevronLeft color="#A0A0A0" size={18} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                      style={{ width: 36, height: 36, backgroundColor: "#252525", borderRadius: 10, alignItems: "center", justifyContent: "center" }}
                    >
                      <ChevronRight color="#A0A0A0" size={18} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Week headers */}
                <View style={{ flexDirection: "row", paddingHorizontal: 16, marginBottom: 4 }}>
                  {WEEK_DAYS_CAL.map((d) => (
                    <View key={d} style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}>
                      <Text style={{ color: "#606060", fontSize: 11, fontWeight: "600" }}>{d}</Text>
                    </View>
                  ))}
                </View>

                {/* Day grid */}
                <View style={{ paddingHorizontal: 12 }}>
                  {calendarRows.map((row, ri) => (
                    <View key={ri} style={{ flexDirection: "row" }}>
                      {row.map((day, ci) => {
                        if (!day) return <View key={ci} style={{ flex: 1, paddingVertical: 4 }} />;
                        const cellDate = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
                        cellDate.setHours(0, 0, 0, 0);
                        const isSelected = sameDay(cellDate, selectedDate);
                        const isToday = sameDay(cellDate, today);
                        return (
                          <TouchableOpacity
                            key={ci}
                            onPress={() => pickDate(day)}
                            style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}
                            activeOpacity={0.7}
                          >
                            <View style={[
                              { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
                              isSelected && { backgroundColor: "#FF5A00" },
                            ]}>
                              <Text style={{
                                fontSize: 16, fontWeight: "600",
                                color: isSelected ? "#FFFFFF" : isToday ? "#FF5A00" : "#FFFFFF",
                              }}>
                                {day}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </View>
            )}

          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

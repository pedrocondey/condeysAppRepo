import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useState, useEffect } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DatePickerInput, dateToISO } from "@/components/ui/DatePickerInput";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Plus,
  Trash2,
  User,
  ChevronRight,
  ChevronLeft,
  LayoutTemplate,
  X,
} from "lucide-react-native";
import type { ExerciseDBExercise } from "@/types/exercisedb";
import { capitalise } from "@/lib/exercisedb";
import { ExercisePicker } from "@/components/ExercisePicker";
import type { ClientProfile, WorkoutPlan } from "@/types/database";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PlanDayExercise {
  exercise: ExerciseDBExercise;
  sets: number;
  reps: number;
  rest_seconds: number;
  notes: string;
}

// ─── TemplatePicker ───────────────────────────────────────────────────────────

interface TemplatePickerProps {
  ptId: string;
  onImport: (dayExercises: PlanDayExercise[][], template: WorkoutPlan) => void;
  onClose: () => void;
}

function TemplatePicker({ ptId, onImport, onClose }: TemplatePickerProps) {
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const { data: templates, isLoading } = useQuery({
    queryKey: ["workout-templates", ptId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_plans")
        .select("*")
        .eq("pt_id", ptId)
        .eq("is_template", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as WorkoutPlan[];
    },
  });

  const filtered = templates?.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase())
  );

  async function handleSelect(template: WorkoutPlan) {
    setLoading(true);
    try {
      const { data: days, error } = await supabase
        .from("workout_days")
        .select("*, workout_day_exercises(*)")
        .eq("workout_plan_id", template.id)
        .order("day_number", { ascending: true });
      if (error) throw error;

      const dayExercises: PlanDayExercise[][] = (days ?? []).map((day) =>
        ((day.workout_day_exercises as any[]) ?? [])
          .sort((a: any, b: any) => a.order_index - b.order_index)
          .map((wde: any) => ({
            exercise: {
              exerciseId: wde.exercisedb_id,
              name: wde.exercise_name,
              gifUrl: wde.exercise_gif_url ?? "",
              targetMuscles: wde.exercise_muscles ?? [],
              bodyParts: [],
              equipments: [],
              secondaryMuscles: [],
              instructions: [],
            },
            sets: wde.sets,
            reps: wde.reps ?? 10,
            rest_seconds: wde.rest_seconds,
            notes: wde.notes ?? "",
          }))
      );

      onImport(dayExercises, template);
    } catch (err: any) {
      Alert.alert("Erro", err.message ?? "Não foi possível importar o template.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-4 pb-3 flex-row items-center gap-3">
        <TouchableOpacity onPress={onClose} className="p-1">
          <ArrowLeft color="#fff" size={22} />
        </TouchableOpacity>
        <Text className="text-text-primary text-xl font-bold flex-1">
          Importar Template
        </Text>
      </View>

      <View className="px-5 mb-3">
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

      {loading && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#FF5A00" size="large" />
          <Text className="text-text-muted mt-3 text-sm">A importar...</Text>
        </View>
      )}

      {!loading && (
        <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
          <View className="gap-3 pb-8">
            {isLoading && (
              <Text className="text-text-muted text-center py-8">A carregar...</Text>
            )}
            {filtered?.map((t) => (
              <TouchableOpacity key={t.id} onPress={() => handleSelect(t)}>
                <Card elevated>
                  <View className="flex-row items-center gap-3">
                    <View className="w-10 h-10 bg-primary/20 rounded-xl items-center justify-center">
                      <LayoutTemplate color="#FF5A00" size={20} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-text-primary font-semibold" numberOfLines={1}>
                        {t.name}
                      </Text>
                      <Text className="text-text-muted text-xs mt-0.5">
                        {t.days_per_week}×/semana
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
                  {search ? "Nenhum template encontrado." : "Ainda não tens templates criados."}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CreateWorkoutScreen() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const { template } = useLocalSearchParams<{ template?: string }>();
  const isTemplate = template === "true";

  // Wizard state
  const [stepIndex, setStepIndex] = useState(0);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [dayExercises, setDayExercises] = useState<PlanDayExercise[][]>([[], [], []]);
  const [showPicker, setShowPicker] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [importedTemplate, setImportedTemplate] = useState<WorkoutPlan | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [overlapError, setOverlapError] = useState<string | null>(null);
  const [checkingOverlap, setCheckingOverlap] = useState(false);

  useEffect(() => {
    setDayExercises((prev) => {
      const next: PlanDayExercise[][] = [];
      for (let i = 0; i < daysPerWeek; i++) {
        next.push(prev[i] ?? []);
      }
      return next;
    });
  }, [daysPerWeek]);

  const { data: clients } = useQuery({
    queryKey: ["clients", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_profiles")
        .select("*, profile:profiles(*)")
        .eq("pt_id", profile!.id);
      if (error) throw error;
      return data as ClientProfile[];
    },
    enabled: !!profile?.id && !isTemplate,
  });

  const currentDayIndex = stepIndex - 1;
  const totalSteps = 1 + daysPerWeek;

  // ─── Overlap check ──────────────────────────────────────────────────────────

  async function checkOverlap(): Promise<string | null> {
    if (isTemplate || !clientId) return null;
    const startISO = dateToISO(startDate);
    const endISO = endDate ? dateToISO(endDate) : null;

    const { data: existing } = await supabase
      .from("workout_plans")
      .select("id, name, start_date, end_date")
      .eq("client_id", clientId)
      .eq("is_active", true)
      .eq("is_template", false);

    const overlap = (existing ?? []).filter((p) => {
      const pStart = new Date(p.start_date);
      const pEnd = p.end_date ? new Date(p.end_date) : null;
      const nEnd = endISO ? new Date(endISO) : null;
      const startsBeforeEnd = !nEnd || pStart <= nEnd;
      const endsAfterStart = !pEnd || pEnd >= new Date(startISO);
      return startsBeforeEnd && endsAfterStart;
    });

    if (overlap.length > 0) {
      return `O cliente já tem o plano "${overlap[0].name}" para estas datas. Escolhe datas que não se sobreponham.`;
    }
    return null;
  }

  // ─── Save mutation ─────────────────────────────────────────────────────────

  const createPlan = useMutation({
    mutationFn: async () => {
      const startISO = isTemplate ? new Date().toISOString().split("T")[0] : dateToISO(startDate);
      const endISO = (!isTemplate && endDate) ? dateToISO(endDate) : null;

      // For templates: auto-generate the name prefix "TEMPLATE 00X : "
      let finalName = name.trim();
      if (isTemplate) {
        const { count } = await supabase
          .from("workout_plans")
          .select("id", { count: "exact", head: true })
          .eq("pt_id", profile!.id)
          .eq("is_template", true);
        const num = String((count ?? 0) + 1).padStart(3, "0");
        finalName = `TEMPLATE ${num} : ${name.trim()}`;
      }

      // Create plan
      const { data: plan, error: planError } = await supabase
        .from("workout_plans")
        .insert({
          name: finalName,
          description: null,
          pt_id: profile!.id,
          client_id: isTemplate ? null : clientId,
          start_date: startISO,
          end_date: endISO,
          days_per_week: daysPerWeek,
          is_active: true,
          is_template: isTemplate,
        })
        .select()
        .single();
      if (planError) throw planError;

      // Create days + exercises
      for (let i = 0; i < daysPerWeek; i++) {
        const { data: day, error: dayError } = await supabase
          .from("workout_days")
          .insert({ workout_plan_id: plan.id, day_number: i + 1, name: null })
          .select()
          .single();
        if (dayError) throw dayError;

        const exercises = dayExercises[i] ?? [];
        if (exercises.length > 0) {
          const { error: exError } = await supabase.from("workout_day_exercises").insert(
            exercises.map((pe, idx) => ({
              workout_day_id: day.id,
              exercisedb_id: pe.exercise.exerciseId,
              exercise_name: pe.exercise.name,
              exercise_gif_url: pe.exercise.gifUrl,
              exercise_muscles: pe.exercise.targetMuscles,
              sets: pe.sets,
              reps: pe.reps,
              rest_seconds: pe.rest_seconds,
              notes: pe.notes || null,
              order_index: idx,
            }))
          );
          if (exError) throw exError;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workout-plans"] });
      queryClient.invalidateQueries({ queryKey: ["workout-templates"] });
      router.back();
    },
    onError: (err: any) => {
      Alert.alert("Erro", err.message ?? "Não foi possível criar o plano.");
    },
  });

  // ─── Helpers ───────────────────────────────────────────────────────────────

  function addExercisesToCurrentDay(exs: ExerciseDBExercise[]) {
    setDayExercises((prev) => {
      const next = prev.map((d) => [...d]);
      next[currentDayIndex] = [
        ...next[currentDayIndex],
        ...exs.map((ex) => ({ exercise: ex, sets: 3, reps: 10, rest_seconds: 60, notes: "" })),
      ];
      return next;
    });
    setShowPicker(false);
  }

  function updateExercise(
    dayIdx: number,
    exId: string,
    field: keyof Omit<PlanDayExercise, "exercise">,
    value: string | number
  ) {
    setDayExercises((prev) => {
      const next = prev.map((d) => [...d]);
      next[dayIdx] = next[dayIdx].map((pe) =>
        pe.exercise.exerciseId === exId ? { ...pe, [field]: value } : pe
      );
      return next;
    });
  }

  function removeExercise(dayIdx: number, exId: string) {
    setDayExercises((prev) => {
      const next = prev.map((d) => [...d]);
      next[dayIdx] = next[dayIdx].filter((pe) => pe.exercise.exerciseId !== exId);
      return next;
    });
  }

  function handleImportTemplate(days: PlanDayExercise[][], tpl: WorkoutPlan) {
    setDaysPerWeek(tpl.days_per_week);
    setDayExercises(days);
    setImportedTemplate(tpl);
    setShowTemplatePicker(false);
  }

  const progressPct = Math.round((stepIndex / totalSteps) * 100);

  // ─── Template picker screen ────────────────────────────────────────────────
  if (showTemplatePicker && profile) {
    return (
      <TemplatePicker
        ptId={profile.id}
        onImport={handleImportTemplate}
        onClose={() => setShowTemplatePicker(false)}
      />
    );
  }

  // ─── Exercise picker screen ────────────────────────────────────────────────
  if (showPicker && stepIndex >= 1) {
    const alreadyIds = new Set(
      (dayExercises[currentDayIndex] ?? []).map((pe) => pe.exercise.exerciseId)
    );
    return (
      <ExercisePicker
        alreadyIds={alreadyIds}
        onConfirm={addExercisesToCurrentDay}
        onClose={() => setShowPicker(false)}
      />
    );
  }

  // ─── Step 0: Info ──────────────────────────────────────────────────────────
  if (stepIndex === 0) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="px-5 pt-4 pb-2 flex-row items-center gap-3">
          <TouchableOpacity onPress={() => router.back()} className="p-1">
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-text-primary text-xl font-bold">
              {isTemplate ? "Novo Template" : "Novo Plano"}
            </Text>
            <Text className="text-text-muted text-xs">Passo 1 de {totalSteps} — Informação</Text>
          </View>
        </View>

        <View className="mx-5 h-1 bg-surface-border rounded-full mb-4">
          <View className="h-1 bg-primary rounded-full" style={{ width: `${progressPct}%` }} />
        </View>

        <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
          <View className="gap-5 py-2 pb-10">
            <Input
              label={isTemplate ? "Nome do template *" : "Nome do plano *"}
              placeholder={isTemplate ? "ex: Força – 3 dias" : "ex: Treino Força – 3 dias"}
              value={name}
              onChangeText={setName}
              error={errors.name}
            />

            {/* Import Template — only for regular plans */}
            {!isTemplate && (
              <View>
                <Text className="text-text-secondary text-sm font-medium mb-2">
                  Template (opcional)
                </Text>
                {importedTemplate ? (
                  <Card elevated>
                    <View className="flex-row items-center gap-3">
                      <View className="w-9 h-9 bg-primary/20 rounded-xl items-center justify-center">
                        <LayoutTemplate color="#FF5A00" size={18} />
                      </View>
                      <View className="flex-1">
                        <Text className="text-text-primary font-semibold text-sm" numberOfLines={1}>
                          {importedTemplate.name}
                        </Text>
                        <Text className="text-text-muted text-xs">
                          {importedTemplate.days_per_week} dia{importedTemplate.days_per_week !== 1 ? "s" : ""}/semana · Template importado
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setImportedTemplate(null);
                          setDayExercises(Array.from({ length: daysPerWeek }, () => []));
                        }}
                      >
                        <X color="#606060" size={18} />
                      </TouchableOpacity>
                    </View>
                  </Card>
                ) : (
                  <TouchableOpacity
                    onPress={() => setShowTemplatePicker(true)}
                    className="border-2 border-dashed border-surface-border rounded-2xl p-4 flex-row items-center gap-3"
                  >
                    <LayoutTemplate color="#606060" size={20} />
                    <Text className="text-text-muted text-sm">
                      Importar exercícios de um template
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Dates — only for regular plans */}
            {!isTemplate && (
              <>
                <DatePickerInput
                  label="Data de início *"
                  value={startDate}
                  onChange={(d) => { setStartDate(d); setOverlapError(null); }}
                  placeholder="Selecionar data de início"
                />
                <DatePickerInput
                  label="Data de fim"
                  value={endDate}
                  onChange={(d) => { setEndDate(d); setOverlapError(null); }}
                  minimumDate={startDate}
                  placeholder="Selecionar data de fim (opcional)"
                />
                {overlapError && (
                  <Text className="text-red-400 text-xs -mt-2">{overlapError}</Text>
                )}
              </>
            )}

            {/* Days per week stepper — hidden when template is imported */}
            {!importedTemplate && (
              <View>
                <Text className="text-text-secondary text-sm font-medium mb-2">
                  Dias de treino por semana *
                </Text>
                <View className="flex-row items-center gap-4">
                  <TouchableOpacity
                    onPress={() => setDaysPerWeek((d) => Math.max(1, d - 1))}
                    className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
                  >
                    <ChevronLeft color="#fff" size={20} />
                  </TouchableOpacity>
                  <Text className="text-text-primary text-2xl font-bold w-8 text-center">
                    {daysPerWeek}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setDaysPerWeek((d) => Math.min(7, d + 1))}
                    className="w-10 h-10 bg-surface-elevated border border-surface-border rounded-xl items-center justify-center"
                  >
                    <ChevronRight color="#fff" size={20} />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Client picker — only for regular plans */}
            {!isTemplate && (
              <View>
                <Text className="text-text-secondary text-sm font-medium mb-2">
                  Cliente *
                </Text>
                {errors.client && (
                  <Text className="text-red-400 text-xs mb-2">{errors.client}</Text>
                )}
                <View className="gap-2">
                  {clients?.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => { setClientId(c.profile_id); setOverlapError(null); }}
                    >
                      <Card elevated className={clientId === c.profile_id ? "border-primary" : ""}>
                        <View className="flex-row items-center gap-3">
                          <View className="w-9 h-9 bg-surface-border rounded-full items-center justify-center">
                            <User color="#606060" size={16} />
                          </View>
                          <View className="flex-1">
                            <Text className="text-text-primary font-semibold">
                              {c.profile?.full_name ?? "—"}
                            </Text>
                            <Text className="text-text-muted text-xs">{c.profile?.email}</Text>
                          </View>
                          {clientId === c.profile_id && (
                            <Text className="text-primary font-bold">✓</Text>
                          )}
                        </View>
                      </Card>
                    </TouchableOpacity>
                  ))}
                  {!clients?.length && (
                    <Text className="text-text-muted text-sm text-center py-4">
                      Ainda não tens clientes registados.
                    </Text>
                  )}
                </View>
              </View>
            )}

            <Button
              onPress={async () => {
                const e: Record<string, string> = {};
                if (!name.trim()) e.name = "O nome é obrigatório.";
                if (!isTemplate && !clientId) e.client = "Seleciona um cliente.";
                setErrors(e);
                if (Object.keys(e).length) return;

                // Overlap check (regular plans only)
                if (!isTemplate) {
                  setCheckingOverlap(true);
                  const msg = await checkOverlap();
                  setCheckingOverlap(false);
                  if (msg) {
                    setOverlapError(msg);
                    return;
                  }
                }

                setStepIndex(1);
              }}
              loading={checkingOverlap}
              fullWidth
            >
              Continuar →
            </Button>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Steps 1..N: Day exercises ─────────────────────────────────────────────
  const dayNum = stepIndex;
  const isLastDay = stepIndex === daysPerWeek;
  const exercises = dayExercises[currentDayIndex] ?? [];
  const hasMinExercise = exercises.length > 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-4 pb-2 flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <TouchableOpacity onPress={() => setStepIndex((s) => s - 1)} className="p-1">
            <ArrowLeft color="#fff" size={22} />
          </TouchableOpacity>
          <View>
            <Text className="text-text-primary text-xl font-bold">Dia {dayNum}</Text>
            <Text className="text-text-muted text-xs">
              Passo {stepIndex + 1} de {totalSteps} — {exercises.length} exercício{exercises.length !== 1 ? "s" : ""}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => setShowPicker(true)}
          className="flex-row items-center gap-1.5 bg-primary/20 px-3 py-2 rounded-xl"
        >
          <Plus color="#FF5A00" size={16} />
          <Text className="text-primary font-semibold text-sm">Adicionar</Text>
        </TouchableOpacity>
      </View>

      <View className="mx-5 h-1 bg-surface-border rounded-full mb-4">
        <View className="h-1 bg-primary rounded-full" style={{ width: `${progressPct}%` }} />
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-3 py-2 pb-10">
          {exercises.length === 0 && (
            <TouchableOpacity
              onPress={() => setShowPicker(true)}
              className="border-2 border-dashed border-surface-border rounded-2xl p-8 items-center"
            >
              <Plus color="#606060" size={28} />
              <Text className="text-text-muted text-sm mt-2 text-center">
                Adiciona exercícios para o Dia {dayNum}{"\n"}a partir de 1500+ opções com GIFs
              </Text>
            </TouchableOpacity>
          )}

          {exercises.map((pe, idx) => (
            <Card key={pe.exercise.exerciseId} elevated>
              <View className="flex-row items-center gap-3 mb-3">
                <Image
                  source={pe.exercise.gifUrl}
                  style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: "#252525" }}
                  contentFit="cover"
                  autoplay
                />
                <View className="flex-1">
                  <Text className="text-text-primary font-semibold capitalize" numberOfLines={1}>
                    {idx + 1}. {pe.exercise.name}
                  </Text>
                  <Text className="text-text-muted text-xs">
                    {pe.exercise.targetMuscles.map(capitalise).join(", ")}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => removeExercise(currentDayIndex, pe.exercise.exerciseId)}>
                  <Trash2 color="#EF4444" size={16} />
                </TouchableOpacity>
              </View>

              <View className="flex-row gap-3 mb-3">
                {(["sets", "reps", "rest_seconds"] as const).map((field) => (
                  <View key={field} className="flex-1">
                    <Text className="text-text-muted text-xs mb-1">
                      {field === "sets" ? "Séries" : field === "reps" ? "Reps" : "Desc. (s)"}
                    </Text>
                    <Input
                      value={String(pe[field])}
                      onChangeText={(v) =>
                        updateExercise(currentDayIndex, pe.exercise.exerciseId, field, parseInt(v) || 0)
                      }
                      keyboardType="number-pad"
                    />
                  </View>
                ))}
              </View>

              <Input
                placeholder="Observações (opcional)"
                value={pe.notes}
                onChangeText={(v) =>
                  updateExercise(currentDayIndex, pe.exercise.exerciseId, "notes", v)
                }
              />
            </Card>
          ))}

          {!hasMinExercise && (
            <Text className="text-text-muted text-xs text-center py-1">
              Adiciona pelo menos 1 exercício para continuar.
            </Text>
          )}

          {isLastDay ? (
            <Button
              onPress={() => createPlan.mutate()}
              loading={createPlan.isPending}
              disabled={!hasMinExercise}
              fullWidth
            >
              {isTemplate ? "Criar Template" : "Criar Plano"}
            </Button>
          ) : (
            <Button
              onPress={() => setStepIndex((s) => s + 1)}
              disabled={!hasMinExercise}
              fullWidth
            >
              Próximo dia →
            </Button>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

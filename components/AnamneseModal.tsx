import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import {
  X,
  ChevronRight,
  ChevronLeft,
  Check,
  Edit2,
  ClipboardList,
  Target,
  Heart,
  Pill,
  Dumbbell,
  Leaf,
  Activity,
  FileText,
} from "lucide-react-native";
import type { Anamnese, Profile } from "@/types/database";

// ─── Constants ───────────────────────────────────────────────────────────────

const TRAINING_GOALS = [
  { value: "weight_loss", label: "Perda de peso" },
  { value: "muscle_gain", label: "Ganho muscular" },
  { value: "conditioning", label: "Condicionamento" },
  { value: "health", label: "Saúde" },
  { value: "performance", label: "Performance" },
  { value: "rehab", label: "Reabilitação" },
  { value: "flexibility", label: "Flexibilidade" },
  { value: "other", label: "Outro" },
];

const GENDER_OPTIONS = [
  { value: "male", label: "Masculino" },
  { value: "female", label: "Feminino" },
  { value: "other", label: "Outro" },
];

const FITNESS_OPTIONS = [
  { value: "beginner", label: "Iniciante" },
  { value: "intermediate", label: "Intermédio" },
  { value: "advanced", label: "Avançado" },
];

const DIET_OPTIONS = [
  { value: "omnivore", label: "Omnívoro" },
  { value: "vegetarian", label: "Vegetariano" },
  { value: "vegan", label: "Vegano" },
  { value: "other", label: "Outro" },
];

const SECTIONS = [
  { icon: ClipboardList, label: "Dados Pessoais" },
  { icon: Target, label: "Objetivo" },
  { icon: Heart, label: "Saúde" },
  { icon: Pill, label: "Medicação" },
  { icon: Dumbbell, label: "Atividade" },
  { icon: Leaf, label: "Hábitos" },
  { icon: Activity, label: "Avaliação" },
  { icon: FileText, label: "Termos" },
];

// ─── Mini Components ──────────────────────────────────────────────────────────

function FormLabel({ children }: { children: string }) {
  return (
    <Text className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1.5">
      {children}
    </Text>
  );
}

function FormField({
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  keyboardType = "default",
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChangeText: (v: string) => void;
  multiline?: boolean;
  keyboardType?: "default" | "numeric" | "phone-pad";
}) {
  return (
    <View className="mb-4">
      <FormLabel>{label}</FormLabel>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#606060"
        keyboardType={keyboardType}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        className={`bg-surface-elevated border border-surface-border rounded-2xl px-4 text-text-primary text-sm ${
          multiline ? "py-3 min-h-[80px]" : "py-3.5"
        }`}
        style={multiline ? { textAlignVertical: "top" } : undefined}
      />
    </View>
  );
}

function BooleanToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="mb-4">
      <FormLabel>{label}</FormLabel>
      <View className="flex-row gap-2">
        <TouchableOpacity
          onPress={() => onChange(true)}
          className={`flex-1 py-3 rounded-2xl items-center border ${
            value
              ? "bg-primary/10 border-primary/40"
              : "bg-surface-elevated border-surface-border"
          }`}
        >
          <Text
            className={value ? "text-primary font-semibold text-sm" : "text-text-secondary text-sm"}
          >
            Sim
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onChange(false)}
          className={`flex-1 py-3 rounded-2xl items-center border ${
            !value
              ? "bg-primary/10 border-primary/40"
              : "bg-surface-elevated border-surface-border"
          }`}
        >
          <Text
            className={!value ? "text-primary font-semibold text-sm" : "text-text-secondary text-sm"}
          >
            Não
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function SegmentSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View className="mb-4">
      <FormLabel>{label}</FormLabel>
      <View className="flex-row flex-wrap gap-2">
        {options.map((opt) => (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onChange(opt.value)}
            className={`px-4 py-2.5 rounded-2xl border ${
              value === opt.value
                ? "bg-primary/10 border-primary/40"
                : "bg-surface-elevated border-surface-border"
            }`}
          >
            <Text
              className={
                value === opt.value
                  ? "text-primary font-semibold text-sm"
                  : "text-text-secondary text-sm"
              }
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function ChipMultiSelect({
  label,
  options,
  values,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  values: string[];
  onChange: (v: string[]) => void;
}) {
  function toggle(val: string) {
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  }
  return (
    <View className="mb-4">
      <FormLabel>{label}</FormLabel>
      <View className="flex-row flex-wrap gap-2">
        {options.map((opt) => {
          const selected = values.includes(opt.value);
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => toggle(opt.value)}
              className={`flex-row items-center gap-1.5 px-3.5 py-2 rounded-2xl border ${
                selected
                  ? "bg-primary/10 border-primary/40"
                  : "bg-surface-elevated border-surface-border"
              }`}
            >
              {selected && <Check color="#FF5A00" size={12} />}
              <Text
                className={
                  selected
                    ? "text-primary font-semibold text-xs"
                    : "text-text-secondary text-xs"
                }
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function StressSlider({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <View className="mb-4">
      <FormLabel>Nível de stress (1–10)</FormLabel>
      <View className="flex-row gap-1.5 flex-wrap">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <TouchableOpacity
            key={n}
            onPress={() => onChange(n)}
            className={`w-8 h-8 rounded-xl items-center justify-center border ${
              value === n
                ? "bg-primary border-primary/60"
                : "bg-surface-elevated border-surface-border"
            }`}
          >
            <Text
              className={
                value === n ? "text-white font-bold text-xs" : "text-text-muted text-xs"
              }
            >
              {n}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ─── Read-only field ──────────────────────────────────────────────────────────

function DetailRow({
  label,
  value,
}: {
  label: string;
  value?: string | number | boolean | null;
}) {
  if (value === null || value === undefined || value === "") return null;
  const displayValue =
    typeof value === "boolean" ? (value ? "Sim" : "Não") : String(value);
  return (
    <View className="flex-row justify-between items-start mb-3 gap-4">
      <Text className="text-text-muted text-sm flex-1">{label}</Text>
      <Text className="text-text-primary text-sm font-medium text-right flex-1">
        {displayValue}
      </Text>
    </View>
  );
}

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-6">
      <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mb-3">
        {title}
      </Text>
      <View className="bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3">
        {children}
      </View>
    </View>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────

type FormData = {
  birth_date: string;
  gender: string;
  height_cm: string;
  phone: string;
  address: string;
  training_goals: string[];
  specific_goal: string;
  training_frequency_per_week: string;
  preferred_schedule: string;
  has_diseases: boolean;
  diseases: string;
  has_surgeries: boolean;
  surgeries: string;
  has_injuries: boolean;
  injuries: string;
  family_history: string;
  allergies: string;
  takes_medication: boolean;
  medications: string;
  is_currently_active: boolean;
  past_sports: string;
  years_training: string;
  training_type: string;
  smokes: boolean;
  drinks_alcohol: boolean;
  sleep_hours_per_night: string;
  stress_level: number | null;
  diet_type: string;
  water_intake_liters: string;
  fitness_level: string;
  posture_notes: string;
  flexibility_notes: string;
  cardiovascular_notes: string;
  strength_notes: string;
  general_assessment: string;
  terms_accepted: boolean;
};

function buildFormData(
  anamnese: Anamnese | null,
  profile: Profile
): FormData {
  return {
    birth_date: anamnese?.birth_date ?? "",
    gender: anamnese?.gender ?? "",
    height_cm: anamnese?.height_cm != null ? String(anamnese.height_cm) : "",
    phone: anamnese?.phone ?? "",
    address: anamnese?.address ?? "",
    training_goals: anamnese?.training_goals ?? [],
    specific_goal: anamnese?.specific_goal ?? "",
    training_frequency_per_week:
      anamnese?.training_frequency_per_week != null
        ? String(anamnese.training_frequency_per_week)
        : "",
    preferred_schedule: anamnese?.preferred_schedule ?? "",
    has_diseases: anamnese?.has_diseases ?? false,
    diseases: anamnese?.diseases ?? "",
    has_surgeries: anamnese?.has_surgeries ?? false,
    surgeries: anamnese?.surgeries ?? "",
    has_injuries: anamnese?.has_injuries ?? false,
    injuries: anamnese?.injuries ?? "",
    family_history: anamnese?.family_history ?? "",
    allergies: anamnese?.allergies ?? "",
    takes_medication: anamnese?.takes_medication ?? false,
    medications: anamnese?.medications ?? "",
    is_currently_active: anamnese?.is_currently_active ?? false,
    past_sports: anamnese?.past_sports ?? "",
    years_training:
      anamnese?.years_training != null ? String(anamnese.years_training) : "",
    training_type: anamnese?.training_type ?? "",
    smokes: anamnese?.smokes ?? false,
    drinks_alcohol: anamnese?.drinks_alcohol ?? false,
    sleep_hours_per_night:
      anamnese?.sleep_hours_per_night != null
        ? String(anamnese.sleep_hours_per_night)
        : "",
    stress_level: anamnese?.stress_level ?? null,
    diet_type: anamnese?.diet_type ?? "",
    water_intake_liters:
      anamnese?.water_intake_liters != null
        ? String(anamnese.water_intake_liters)
        : "",
    fitness_level: anamnese?.fitness_level ?? "",
    posture_notes: anamnese?.posture_notes ?? "",
    flexibility_notes: anamnese?.flexibility_notes ?? "",
    cardiovascular_notes: anamnese?.cardiovascular_notes ?? "",
    strength_notes: anamnese?.strength_notes ?? "",
    general_assessment: anamnese?.general_assessment ?? "",
    terms_accepted: anamnese?.terms_accepted ?? false,
  };
}

function formDataToPayload(
  form: FormData,
  clientId: string,
  ptId: string
) {
  return {
    client_id: clientId,
    pt_id: ptId,
    birth_date: form.birth_date || null,
    gender: (form.gender || null) as Anamnese["gender"],
    height_cm: form.height_cm ? parseFloat(form.height_cm) : null,
    phone: form.phone || null,
    address: form.address || null,
    training_goals: form.training_goals,
    specific_goal: form.specific_goal || null,
    training_frequency_per_week: form.training_frequency_per_week
      ? parseInt(form.training_frequency_per_week)
      : null,
    preferred_schedule: form.preferred_schedule || null,
    has_diseases: form.has_diseases,
    diseases: form.diseases || null,
    has_surgeries: form.has_surgeries,
    surgeries: form.surgeries || null,
    has_injuries: form.has_injuries,
    injuries: form.injuries || null,
    family_history: form.family_history || null,
    allergies: form.allergies || null,
    takes_medication: form.takes_medication,
    medications: form.medications || null,
    is_currently_active: form.is_currently_active,
    past_sports: form.past_sports || null,
    years_training: form.years_training ? parseInt(form.years_training) : null,
    training_type: form.training_type || null,
    smokes: form.smokes,
    drinks_alcohol: form.drinks_alcohol,
    sleep_hours_per_night: form.sleep_hours_per_night
      ? parseFloat(form.sleep_hours_per_night)
      : null,
    stress_level: form.stress_level,
    diet_type: form.diet_type || null,
    water_intake_liters: form.water_intake_liters
      ? parseFloat(form.water_intake_liters)
      : null,
    fitness_level: (form.fitness_level || null) as Anamnese["fitness_level"],
    posture_notes: form.posture_notes || null,
    flexibility_notes: form.flexibility_notes || null,
    cardiovascular_notes: form.cardiovascular_notes || null,
    strength_notes: form.strength_notes || null,
    general_assessment: form.general_assessment || null,
    terms_accepted: form.terms_accepted,
    terms_accepted_at: form.terms_accepted ? new Date().toISOString() : null,
  };
}

// ─── Section renderers ────────────────────────────────────────────────────────

function Section1({
  form,
  set,
  profile,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
  profile: Profile;
}) {
  return (
    <View>
      {/* Pre-filled readonly */}
      <View className="mb-4 p-4 bg-surface-elevated border border-surface-border rounded-2xl gap-2">
        <Text className="text-text-muted text-xs uppercase tracking-wider font-semibold mb-1">
          Dados do perfil
        </Text>
        <Text className="text-text-primary text-sm font-semibold">
          {profile.full_name ?? "—"}
        </Text>
        <Text className="text-text-muted text-sm">{profile.email}</Text>
      </View>

      <FormField
        label="Data de nascimento (AAAA-MM-DD)"
        placeholder="ex: 1990-05-20"
        value={form.birth_date}
        onChangeText={(v) => set("birth_date", v)}
      />
      <SegmentSelect
        label="Género"
        options={GENDER_OPTIONS}
        value={form.gender}
        onChange={(v) => set("gender", v)}
      />
      <FormField
        label="Altura (cm)"
        placeholder="ex: 175"
        value={form.height_cm}
        onChangeText={(v) => set("height_cm", v)}
        keyboardType="numeric"
      />
      <FormField
        label="Telefone"
        placeholder="+351 912 345 678"
        value={form.phone}
        onChangeText={(v) => set("phone", v)}
        keyboardType="phone-pad"
      />
      <FormField
        label="Morada"
        placeholder="Rua, cidade"
        value={form.address}
        onChangeText={(v) => set("address", v)}
        multiline
      />
    </View>
  );
}

function Section2({
  form,
  set,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
}) {
  return (
    <View>
      <ChipMultiSelect
        label="Objetivos (seleciona todos os que se aplicam)"
        options={TRAINING_GOALS}
        values={form.training_goals}
        onChange={(v) => set("training_goals", v)}
      />
      <FormField
        label="Objetivo específico"
        placeholder="Descreve o teu objetivo principal..."
        value={form.specific_goal}
        onChangeText={(v) => set("specific_goal", v)}
        multiline
      />
      <FormField
        label="Frequência de treino (vezes/semana)"
        placeholder="ex: 3"
        value={form.training_frequency_per_week}
        onChangeText={(v) => set("training_frequency_per_week", v)}
        keyboardType="numeric"
      />
      <FormField
        label="Horário preferido"
        placeholder="ex: Manhã, Pós-trabalho"
        value={form.preferred_schedule}
        onChangeText={(v) => set("preferred_schedule", v)}
      />
    </View>
  );
}

function Section3({
  form,
  set,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
}) {
  return (
    <View>
      <BooleanToggle
        label="Doenças / Condições de saúde"
        value={form.has_diseases}
        onChange={(v) => set("has_diseases", v)}
      />
      {form.has_diseases && (
        <FormField
          label="Quais?"
          placeholder="ex: Diabetes, hipertensão..."
          value={form.diseases}
          onChangeText={(v) => set("diseases", v)}
          multiline
        />
      )}
      <BooleanToggle
        label="Cirurgias anteriores"
        value={form.has_surgeries}
        onChange={(v) => set("has_surgeries", v)}
      />
      {form.has_surgeries && (
        <FormField
          label="Quais? Quando?"
          placeholder="ex: Joelho (2019)"
          value={form.surgeries}
          onChangeText={(v) => set("surgeries", v)}
          multiline
        />
      )}
      <BooleanToggle
        label="Lesões / Limitações físicas"
        value={form.has_injuries}
        onChange={(v) => set("has_injuries", v)}
      />
      {form.has_injuries && (
        <FormField
          label="Quais?"
          placeholder="ex: Dor lombar crónica"
          value={form.injuries}
          onChangeText={(v) => set("injuries", v)}
          multiline
        />
      )}
      <FormField
        label="Histórico familiar relevante"
        placeholder="ex: Doenças cardiovasculares na família"
        value={form.family_history}
        onChangeText={(v) => set("family_history", v)}
        multiline
      />
      <FormField
        label="Alergias"
        placeholder="ex: Pólen, látex"
        value={form.allergies}
        onChangeText={(v) => set("allergies", v)}
      />
    </View>
  );
}

function Section4({
  form,
  set,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
}) {
  return (
    <View>
      <BooleanToggle
        label="Toma alguma medicação?"
        value={form.takes_medication}
        onChange={(v) => set("takes_medication", v)}
      />
      {form.takes_medication && (
        <FormField
          label="Lista de medicamentos"
          placeholder="ex: Metformina 500mg, 2x/dia"
          value={form.medications}
          onChangeText={(v) => set("medications", v)}
          multiline
        />
      )}
    </View>
  );
}

function Section5({
  form,
  set,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
}) {
  return (
    <View>
      <BooleanToggle
        label="Pratica atividade física atualmente?"
        value={form.is_currently_active}
        onChange={(v) => set("is_currently_active", v)}
      />
      <FormField
        label="Desportos / atividades anteriores"
        placeholder="ex: Futebol, natação"
        value={form.past_sports}
        onChangeText={(v) => set("past_sports", v)}
      />
      <FormField
        label="Anos de treino"
        placeholder="ex: 3"
        value={form.years_training}
        onChangeText={(v) => set("years_training", v)}
        keyboardType="numeric"
      />
      <FormField
        label="Tipo de treino preferido"
        placeholder="ex: Musculação, cardio, funcional"
        value={form.training_type}
        onChangeText={(v) => set("training_type", v)}
      />
    </View>
  );
}

function Section6({
  form,
  set,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
}) {
  return (
    <View>
      <BooleanToggle
        label="Fuma?"
        value={form.smokes}
        onChange={(v) => set("smokes", v)}
      />
      <BooleanToggle
        label="Consome álcool?"
        value={form.drinks_alcohol}
        onChange={(v) => set("drinks_alcohol", v)}
      />
      <FormField
        label="Horas de sono por noite"
        placeholder="ex: 7.5"
        value={form.sleep_hours_per_night}
        onChangeText={(v) => set("sleep_hours_per_night", v)}
        keyboardType="numeric"
      />
      <StressSlider
        value={form.stress_level}
        onChange={(v) => set("stress_level", v)}
      />
      <SegmentSelect
        label="Tipo de dieta"
        options={DIET_OPTIONS}
        value={form.diet_type}
        onChange={(v) => set("diet_type", v)}
      />
      <FormField
        label="Ingestão de água (litros/dia)"
        placeholder="ex: 2.0"
        value={form.water_intake_liters}
        onChangeText={(v) => set("water_intake_liters", v)}
        keyboardType="numeric"
      />
    </View>
  );
}

function Section7({
  form,
  set,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
}) {
  return (
    <View>
      <SegmentSelect
        label="Nível de condição física"
        options={FITNESS_OPTIONS}
        value={form.fitness_level}
        onChange={(v) => set("fitness_level", v)}
      />
      <FormField
        label="Observações posturais"
        placeholder="ex: Hipercifose, escoliose leve..."
        value={form.posture_notes}
        onChangeText={(v) => set("posture_notes", v)}
        multiline
      />
      <FormField
        label="Observações de flexibilidade"
        placeholder="ex: Limitação nos isquiotibiais..."
        value={form.flexibility_notes}
        onChangeText={(v) => set("flexibility_notes", v)}
        multiline
      />
      <FormField
        label="Observações cardiovasculares"
        placeholder="ex: FC repouso 68 bpm..."
        value={form.cardiovascular_notes}
        onChangeText={(v) => set("cardiovascular_notes", v)}
        multiline
      />
      <FormField
        label="Observações de força"
        placeholder="ex: Boa força nos membros superiores..."
        value={form.strength_notes}
        onChangeText={(v) => set("strength_notes", v)}
        multiline
      />
      <FormField
        label="Avaliação geral"
        placeholder="Notas gerais sobre o estado físico inicial..."
        value={form.general_assessment}
        onChangeText={(v) => set("general_assessment", v)}
        multiline
      />
    </View>
  );
}

function Section8({
  form,
  set,
  clientName,
}: {
  form: FormData;
  set: (k: keyof FormData, v: any) => void;
  clientName: string;
}) {
  return (
    <View>
      <View className="bg-surface-elevated border border-surface-border rounded-2xl p-4 mb-5">
        <Text className="text-text-primary text-sm leading-relaxed">
          Eu, <Text className="font-semibold">{clientName}</Text>, declaro que as
          informações prestadas são verdadeiras e completas. Estou ciente dos riscos
          associados à prática de atividade física e autorizo o meu personal
          trainer a utilizar estes dados para elaborar e ajustar o meu programa de
          treino. Comprometo-me a informar qualquer alteração no meu estado de
          saúde que possa influenciar a minha prática desportiva.
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => set("terms_accepted", !form.terms_accepted)}
        className={`flex-row items-center gap-3 p-4 rounded-2xl border ${
          form.terms_accepted
            ? "bg-primary/10 border-primary/40"
            : "bg-surface-elevated border-surface-border"
        }`}
      >
        <View
          className={`w-5 h-5 rounded-md items-center justify-center border ${
            form.terms_accepted ? "bg-primary border-primary" : "border-surface-border"
          }`}
        >
          {form.terms_accepted && <Check color="#fff" size={12} />}
        </View>
        <Text
          className={
            form.terms_accepted
              ? "text-primary font-semibold text-sm"
              : "text-text-secondary text-sm"
          }
        >
          Li e aceito o termo de responsabilidade
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Detail view ──────────────────────────────────────────────────────────────

function AnamneseDetailView({
  anamnese,
  clientName,
  clientEmail,
}: {
  anamnese: Anamnese;
  clientName: string;
  clientEmail: string;
}) {
  const genderLabel =
    GENDER_OPTIONS.find((g) => g.value === anamnese.gender)?.label ?? anamnese.gender;
  const fitnessLabel =
    FITNESS_OPTIONS.find((f) => f.value === anamnese.fitness_level)?.label ??
    anamnese.fitness_level;
  const dietLabel =
    DIET_OPTIONS.find((d) => d.value === anamnese.diet_type)?.label ?? anamnese.diet_type;
  const goalLabels = anamnese.training_goals
    .map((g) => TRAINING_GOALS.find((tg) => tg.value === g)?.label ?? g)
    .join(", ");

  return (
    <ScrollView
      className="flex-1 px-5"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 32, paddingTop: 8 }}
    >
      <DetailSection title="Dados Pessoais">
        <DetailRow label="Nome" value={clientName} />
        <DetailRow label="Email" value={clientEmail} />
        <DetailRow label="Data de nascimento" value={anamnese.birth_date} />
        <DetailRow label="Género" value={genderLabel} />
        <DetailRow label="Altura" value={anamnese.height_cm ? `${anamnese.height_cm} cm` : null} />
        <DetailRow label="Telefone" value={anamnese.phone} />
        <DetailRow label="Morada" value={anamnese.address} />
      </DetailSection>

      <DetailSection title="Objetivo do Treino">
        <DetailRow label="Objetivos" value={goalLabels || null} />
        <DetailRow label="Objetivo específico" value={anamnese.specific_goal} />
        <DetailRow
          label="Frequência"
          value={
            anamnese.training_frequency_per_week
              ? `${anamnese.training_frequency_per_week}x/semana`
              : null
          }
        />
        <DetailRow label="Horário preferido" value={anamnese.preferred_schedule} />
      </DetailSection>

      <DetailSection title="Histórico de Saúde">
        <DetailRow label="Doenças" value={anamnese.has_diseases ? (anamnese.diseases ?? "Sim") : "Não"} />
        <DetailRow label="Cirurgias" value={anamnese.has_surgeries ? (anamnese.surgeries ?? "Sim") : "Não"} />
        <DetailRow label="Lesões" value={anamnese.has_injuries ? (anamnese.injuries ?? "Sim") : "Não"} />
        <DetailRow label="Histórico familiar" value={anamnese.family_history} />
        <DetailRow label="Alergias" value={anamnese.allergies} />
      </DetailSection>

      <DetailSection title="Medicação">
        <DetailRow label="Toma medicação" value={anamnese.takes_medication} />
        {anamnese.takes_medication && (
          <DetailRow label="Medicamentos" value={anamnese.medications} />
        )}
      </DetailSection>

      <DetailSection title="Histórico de Atividade Física">
        <DetailRow label="Ativo atualmente" value={anamnese.is_currently_active} />
        <DetailRow label="Desportos anteriores" value={anamnese.past_sports} />
        <DetailRow
          label="Anos de treino"
          value={anamnese.years_training != null ? String(anamnese.years_training) : null}
        />
        <DetailRow label="Tipo de treino" value={anamnese.training_type} />
      </DetailSection>

      <DetailSection title="Hábitos de Vida">
        <DetailRow label="Fuma" value={anamnese.smokes} />
        <DetailRow label="Álcool" value={anamnese.drinks_alcohol} />
        <DetailRow
          label="Sono"
          value={anamnese.sleep_hours_per_night ? `${anamnese.sleep_hours_per_night}h/noite` : null}
        />
        <DetailRow
          label="Nível de stress"
          value={anamnese.stress_level != null ? `${anamnese.stress_level}/10` : null}
        />
        <DetailRow label="Dieta" value={dietLabel} />
        <DetailRow
          label="Água"
          value={anamnese.water_intake_liters ? `${anamnese.water_intake_liters}L/dia` : null}
        />
      </DetailSection>

      <DetailSection title="Avaliação Física Inicial">
        <DetailRow label="Nível de condição" value={fitnessLabel} />
        <DetailRow label="Postura" value={anamnese.posture_notes} />
        <DetailRow label="Flexibilidade" value={anamnese.flexibility_notes} />
        <DetailRow label="Cardiovascular" value={anamnese.cardiovascular_notes} />
        <DetailRow label="Força" value={anamnese.strength_notes} />
        <DetailRow label="Avaliação geral" value={anamnese.general_assessment} />
      </DetailSection>

      <DetailSection title="Termo de Responsabilidade">
        <DetailRow label="Aceite" value={anamnese.terms_accepted} />
        {anamnese.terms_accepted_at && (
          <DetailRow
            label="Data"
            value={new Date(anamnese.terms_accepted_at).toLocaleDateString("pt-PT")}
          />
        )}
      </DetailSection>
    </ScrollView>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

interface AnamneseModalProps {
  visible: boolean;
  onClose: () => void;
  clientId: string;
  ptId: string;
  clientProfile: Profile;
  anamnese: Anamnese | null;
  /** Called after a successful save so parent can refetch */
  onSaved: () => void;
  /** Open directly in edit mode */
  startInEdit?: boolean;
}

export function AnamneseModal({
  visible,
  onClose,
  clientId,
  ptId,
  clientProfile,
  anamnese,
  onSaved,
  startInEdit = false,
}: AnamneseModalProps) {
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"detail" | "edit">(
    anamnese && !startInEdit ? "detail" : "edit"
  );
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(() =>
    buildFormData(anamnese, clientProfile)
  );
  const [saveError, setSaveError] = useState("");

  // Re-sync when anamnese changes (e.g. after save)
  useEffect(() => {
    setForm(buildFormData(anamnese, clientProfile));
    setMode(anamnese && !startInEdit ? "detail" : "edit");
    setStep(0);
  }, [anamnese, visible]);

  function set(k: keyof FormData, v: any) {
    setForm((prev) => ({ ...prev, [k]: v }));
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = formDataToPayload(form, clientId, ptId);
      if (anamnese) {
        // Update
        const { error } = await supabase
          .from("anamneses")
          .update(payload)
          .eq("id", anamnese.id);
        if (error) throw error;
      } else {
        // Insert
        const { error } = await supabase.from("anamneses").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["anamnese", clientId] });
      onSaved();
      setSaveError("");
      onClose();
    },
    onError: (err: any) => {
      setSaveError(err.message ?? "Erro ao guardar anamnese.");
    },
  });

  function handleClose() {
    setSaveError("");
    setStep(0);
    onClose();
  }

  const clientName = clientProfile.full_name ?? "—";
  const clientEmail = clientProfile.email;

  const TOTAL_STEPS = 8;

  function renderStep() {
    switch (step) {
      case 0:
        return <Section1 form={form} set={set} profile={clientProfile} />;
      case 1:
        return <Section2 form={form} set={set} />;
      case 2:
        return <Section3 form={form} set={set} />;
      case 3:
        return <Section4 form={form} set={set} />;
      case 4:
        return <Section5 form={form} set={set} />;
      case 5:
        return <Section6 form={form} set={set} />;
      case 6:
        return <Section7 form={form} set={set} />;
      case 7:
        return (
          <Section8 form={form} set={set} clientName={clientName} />
        );
      default:
        return null;
    }
  }

  const isLastStep = step === TOTAL_STEPS - 1;
  const SectionIcon = SECTIONS[step]?.icon ?? ClipboardList;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-background">
        {/* Header */}
        <View className="px-5 pt-5 pb-4 flex-row items-center justify-between border-b border-surface-border">
          <View className="flex-row items-center gap-2 flex-1">
            {mode === "edit" && (
              <View className="w-8 h-8 bg-primary/10 rounded-xl items-center justify-center">
                <SectionIcon color="#FF5A00" size={16} />
              </View>
            )}
            <View className="flex-1">
              <Text className="text-text-primary text-lg font-bold" numberOfLines={1}>
                {mode === "detail"
                  ? "Anamnese"
                  : `${SECTIONS[step].label}`}
              </Text>
              {mode === "edit" && (
                <Text className="text-text-muted text-xs">
                  Passo {step + 1} de {TOTAL_STEPS}
                </Text>
              )}
            </View>
          </View>
          <View className="flex-row items-center gap-2">
            {mode === "detail" && (
              <TouchableOpacity
                onPress={() => {
                  setStep(0);
                  setMode("edit");
                }}
                className="flex-row items-center gap-1.5 bg-surface-elevated border border-surface-border rounded-xl px-3 py-2"
              >
                <Edit2 color="#A0A0A0" size={14} />
                <Text className="text-text-secondary text-sm font-medium">
                  Editar
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={handleClose} className="p-1">
              <X color="#606060" size={22} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Progress bar (edit mode) */}
        {mode === "edit" && (
          <View className="px-5 pt-3 pb-2">
            <View className="flex-row gap-1">
              {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
                <View
                  key={i}
                  className={`flex-1 h-1 rounded-full ${
                    i <= step ? "bg-primary" : "bg-surface-elevated"
                  }`}
                />
              ))}
            </View>
          </View>
        )}

        {/* Content */}
        {mode === "detail" && anamnese ? (
          <AnamneseDetailView
            anamnese={anamnese}
            clientName={clientName}
            clientEmail={clientEmail}
          />
        ) : (
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="flex-1"
          >
            <ScrollView
              className="flex-1 px-5"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
              keyboardShouldPersistTaps="handled"
            >
              {renderStep()}
            </ScrollView>
          </KeyboardAvoidingView>
        )}

        {/* Footer (edit mode) */}
        {mode === "edit" && (
          <View className="px-5 pb-8 pt-3 border-t border-surface-border gap-3">
            {!!saveError && (
              <View className="bg-error/10 border border-error/30 rounded-2xl px-4 py-3">
                <Text className="text-error text-sm">{saveError}</Text>
              </View>
            )}
            <View className="flex-row gap-3">
              {step > 0 && (
                <TouchableOpacity
                  onPress={() => setStep((s) => s - 1)}
                  className="flex-row items-center gap-1.5 bg-surface-elevated border border-surface-border rounded-2xl px-5 py-3.5"
                >
                  <ChevronLeft color="#A0A0A0" size={18} />
                  <Text className="text-text-secondary font-semibold text-sm">
                    Anterior
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  if (isLastStep) {
                    saveMutation.mutate();
                  } else {
                    setStep((s) => s + 1);
                  }
                }}
                disabled={saveMutation.isPending}
                className={`flex-1 flex-row items-center justify-center gap-2 bg-primary rounded-2xl py-3.5 ${
                  saveMutation.isPending ? "opacity-60" : ""
                }`}
              >
                {saveMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : isLastStep ? (
                  <>
                    <Check color="#fff" size={18} />
                    <Text className="text-white font-semibold">Guardar</Text>
                  </>
                ) : (
                  <>
                    <Text className="text-white font-semibold text-sm">
                      Próximo
                    </Text>
                    <ChevronRight color="#fff" size={18} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

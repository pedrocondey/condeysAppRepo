export type UserRole = "admin" | "personal_trainer" | "client";

export type InvitationStatus = "pending" | "accepted" | "expired";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: UserRole;
  status: InvitationStatus;
  token: string;
  invited_by: string;
  pt_id: string | null;
  expires_at: string;
  created_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  description: string | null;
  instructions: string | null;
  muscle_groups: string[];
  equipment: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
  video_url: string | null;
  image_url: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  description: string | null;
  pt_id: string;
  client_id: string | null;
  start_date: string;
  end_date: string | null;
  days_per_week: number;
  is_active: boolean;
  is_template: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkoutDay {
  id: string;
  workout_plan_id: string;
  day_number: number;
  name: string | null;
  workout_day_exercises?: WorkoutDayExercise[];
}

export interface WorkoutDayExercise {
  id: string;
  workout_day_id: string;
  exercisedb_id: string;
  exercise_name: string;
  exercise_gif_url: string | null;
  exercise_muscles: string[] | null;
  sets: number;
  reps: number | null;
  rest_seconds: number;
  notes: string | null;
  order_index: number;
}

export interface WorkoutExerciseLog {
  id: string;
  workout_day_exercise_id: string;
  client_id: string;
  session_date: string;
  set_number: number;
  logged_at: string;
  reps_done: number | null;
  weight_kg: number | null;
  notes: string | null;
}

// Kept for backward compat with existing data; no longer used in new flows
export interface WorkoutPlanExercise {
  id: string;
  workout_plan_id: string;
  exercise_id: string;
  sets: number;
  reps: number | null;
  duration_seconds: number | null;
  rest_seconds: number;
  notes: string | null;
  order_index: number;
  exercise?: Exercise;
}

// Kept for backward compat; no longer used in new flows
export interface ClientPlan {
  id: string;
  client_id: string;
  workout_plan_id: string;
  pt_id: string;
  assigned_at: string;
  is_active: boolean;
  workout_plan?: WorkoutPlan;
}

export interface ClientProfile {
  id: string;
  profile_id: string;
  pt_id: string;
  created_at: string;
  profile?: Profile;
}

export interface BodyMeasurement {
  id: string;
  client_id: string;
  measured_at: string;
  weight_kg: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  abdomen_cm: number | null;
  hip_cm: number | null;
  left_arm_cm: number | null;
  right_arm_cm: number | null;
  left_thigh_cm: number | null;
  right_thigh_cm: number | null;
  left_calf_cm: number | null;
  right_calf_cm: number | null;
  notes: string | null;
  photo_front_url: string | null;
  photo_side_url: string | null;
  photo_back_url: string | null;
  created_at: string;
}

export interface ClientFile {
  id: string;
  client_id: string;
  pt_id: string;
  storage_path: string;
  filename: string;
  mime_type: string;
  file_size: number | null;
  description: string | null;
  uploaded_by: string;
  created_at: string;
  read_at: string | null;
}

export type PTSessionType = "training" | "evaluation";
export type PTSessionStatus = "pending" | "completed" | "cancelled";

export interface PTSession {
  id: string;
  pt_id: string;
  client_id: string;
  type: PTSessionType;
  status: PTSessionStatus;
  scheduled_at: string;
  duration_minutes: number;
  notes: string | null;
  cancellation_reason: string | null;
  client_read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Anamnese {
  id: string;
  client_id: string;
  pt_id: string;

  // Section 1: Dados Pessoais
  birth_date: string | null;
  gender: "male" | "female" | "other" | null;
  height_cm: number | null;
  phone: string | null;
  address: string | null;

  // Section 2: Objetivo do Treino
  training_goals: string[];
  specific_goal: string | null;
  training_frequency_per_week: number | null;
  preferred_schedule: string | null;

  // Section 3: Histórico de Saúde
  has_diseases: boolean;
  diseases: string | null;
  has_surgeries: boolean;
  surgeries: string | null;
  has_injuries: boolean;
  injuries: string | null;
  family_history: string | null;
  allergies: string | null;

  // Section 4: Medicação
  takes_medication: boolean;
  medications: string | null;

  // Section 5: Histórico de Atividade Física
  is_currently_active: boolean;
  past_sports: string | null;
  years_training: number | null;
  training_type: string | null;

  // Section 6: Hábitos de Vida
  smokes: boolean;
  drinks_alcohol: boolean;
  sleep_hours_per_night: number | null;
  stress_level: number | null;
  diet_type: string | null;
  water_intake_liters: number | null;

  // Section 7: Avaliação Física Inicial
  fitness_level: "beginner" | "intermediate" | "advanced" | null;
  posture_notes: string | null;
  flexibility_notes: string | null;
  cardiovascular_notes: string | null;
  strength_notes: string | null;
  general_assessment: string | null;

  // Section 8: Termo de Responsabilidade
  terms_accepted: boolean;
  terms_accepted_at: string | null;

  created_at: string;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "created_at" | "updated_at">;
        Update: Partial<Omit<Profile, "id" | "created_at">>;
      };
      invitations: {
        Row: Invitation;
        Insert: Omit<Invitation, "id" | "created_at">;
        Update: Partial<Omit<Invitation, "id" | "created_at">>;
      };
      exercises: {
        Row: Exercise;
        Insert: Omit<Exercise, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Exercise, "id" | "created_at">>;
      };
      workout_plans: {
        Row: WorkoutPlan;
        Insert: Omit<WorkoutPlan, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<WorkoutPlan, "id" | "created_at">>;
      };
      workout_days: {
        Row: WorkoutDay;
        Insert: Omit<WorkoutDay, "id">;
        Update: Partial<Omit<WorkoutDay, "id">>;
      };
      workout_day_exercises: {
        Row: WorkoutDayExercise;
        Insert: Omit<WorkoutDayExercise, "id">;
        Update: Partial<Omit<WorkoutDayExercise, "id">>;
      };
      workout_exercise_logs: {
        Row: WorkoutExerciseLog;
        Insert: Omit<WorkoutExerciseLog, "id" | "logged_at">;
        Update: Partial<Omit<WorkoutExerciseLog, "id">>;
      };
      workout_plan_exercises: {
        Row: WorkoutPlanExercise;
        Insert: Omit<WorkoutPlanExercise, "id">;
        Update: Partial<Omit<WorkoutPlanExercise, "id">>;
      };
      client_plans: {
        Row: ClientPlan;
        Insert: Omit<ClientPlan, "id" | "assigned_at">;
        Update: Partial<Omit<ClientPlan, "id">>;
      };
      client_profiles: {
        Row: ClientProfile;
        Insert: Omit<ClientProfile, "id" | "created_at">;
        Update: Partial<Omit<ClientProfile, "id" | "created_at">>;
      };
      body_measurements: {
        Row: BodyMeasurement;
        Insert: Omit<BodyMeasurement, "id" | "created_at">;
        Update: Partial<Omit<BodyMeasurement, "id" | "created_at">>;
      };
      anamneses: {
        Row: Anamnese;
        Insert: Omit<Anamnese, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Anamnese, "id" | "created_at">>;
      };
      client_files: {
        Row: ClientFile;
        Insert: Omit<ClientFile, "id" | "created_at">;
        Update: Partial<Omit<ClientFile, "id" | "created_at">>;
      };
    };
  };
}

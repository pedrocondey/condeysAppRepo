import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { PTSession, PTSessionStatus } from "@/types/database";

// ─── Shared types ─────────────────────────────────────────────────────────────

export interface SessionWithClient extends PTSession {
  client: { id: string; full_name: string | null; email: string } | null;
}

export interface ClientSessionNotification extends PTSession {
  pt: { full_name: string | null } | null;
}

// ─── PT: sessions for a specific day ─────────────────────────────────────────

export function usePTSessionsByDate(
  ptId: string | undefined,
  dateISO: string // "YYYY-MM-DD"
) {
  return useQuery({
    queryKey: ["pt-sessions", ptId, dateISO],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pt_sessions")
        .select("*, client:profiles!client_id(id, full_name, email)")
        .eq("pt_id", ptId!)
        .gte("scheduled_at", `${dateISO}T00:00:00.000Z`)
        .lte("scheduled_at", `${dateISO}T23:59:59.999Z`)
        .neq("status", "cancelled")
        .order("scheduled_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as SessionWithClient[];
    },
    enabled: !!ptId && !!dateISO,
  });
}

// ─── PT: date strings with at least one session (for calendar dots) ───────────

export function usePTSessionDates(
  ptId: string | undefined,
  monthStart: string, // ISO "YYYY-MM-DDT00:00:00.000Z"
  monthEnd: string    // ISO "YYYY-MM-DDT23:59:59.999Z"
) {
  return useQuery({
    queryKey: ["pt-session-dates", ptId, monthStart],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pt_sessions")
        .select("scheduled_at")
        .eq("pt_id", ptId!)
        .neq("status", "cancelled")
        .gte("scheduled_at", monthStart)
        .lte("scheduled_at", monthEnd);
      if (error) throw error;
      // Return unique YYYY-MM-DD strings (local date of each session)
      const dates = new Set<string>();
      for (const row of data ?? []) {
        const local = new Date(row.scheduled_at);
        const key = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
        dates.add(key);
      }
      return Array.from(dates);
    },
    enabled: !!ptId,
  });
}

// ─── PT: next upcoming session ────────────────────────────────────────────────

export function usePTNextSession(ptId: string | undefined) {
  return useQuery({
    queryKey: ["pt-next-session", ptId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pt_sessions")
        .select("*, client:profiles!client_id(id, full_name, email)")
        .eq("pt_id", ptId!)
        .eq("status", "pending")
        .gt("scheduled_at", new Date().toISOString())
        .order("scheduled_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as SessionWithClient | null;
    },
    enabled: !!ptId,
  });
}

// ─── PT: today's session stats ────────────────────────────────────────────────

export function usePTSessionsToday(ptId: string | undefined) {
  return useQuery({
    queryKey: ["pt-sessions-today", ptId],
    queryFn: async () => {
      const today = new Date();
      const y = today.getFullYear();
      const m = String(today.getMonth() + 1).padStart(2, "0");
      const d = String(today.getDate()).padStart(2, "0");
      const dateISO = `${y}-${m}-${d}`;

      const { data, error } = await supabase
        .from("pt_sessions")
        .select("status")
        .eq("pt_id", ptId!)
        .gte("scheduled_at", `${dateISO}T00:00:00.000Z`)
        .lte("scheduled_at", `${dateISO}T23:59:59.999Z`)
        .neq("status", "cancelled");
      if (error) throw error;

      const total = data?.length ?? 0;
      const completed = data?.filter((s) => s.status === "completed").length ?? 0;
      return { total, completed };
    },
    enabled: !!ptId,
  });
}

// ─── PT: create session ───────────────────────────────────────────────────────

interface CreateSessionParams {
  ptId: string;
  clientId: string;
  type: "training" | "evaluation";
  scheduledAt: string; // ISO datetime string
  durationMinutes: number;
  notes?: string;
}

export function useCreateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: CreateSessionParams) => {
      // Conflict check: query existing pending/completed sessions for the day
      const newStart = new Date(params.scheduledAt).getTime();
      const newEnd = newStart + params.durationMinutes * 60_000;

      const startOfDay = new Date(params.scheduledAt);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(params.scheduledAt);
      endOfDay.setHours(23, 59, 59, 999);

      const { data: existing, error: fetchError } = await supabase
        .from("pt_sessions")
        .select("scheduled_at, duration_minutes")
        .eq("pt_id", params.ptId)
        .neq("status", "cancelled")
        .gte("scheduled_at", startOfDay.toISOString())
        .lte("scheduled_at", endOfDay.toISOString());

      if (fetchError) throw fetchError;

      for (const s of existing ?? []) {
        const exStart = new Date(s.scheduled_at).getTime();
        const exEnd = exStart + s.duration_minutes * 60_000;
        if (newStart < exEnd && newEnd > exStart) {
          throw new Error("Conflito de horário: já existe uma sessão nesse período.");
        }
      }

      const { data, error } = await supabase
        .from("pt_sessions")
        .insert({
          pt_id: params.ptId,
          client_id: params.clientId,
          type: params.type,
          scheduled_at: params.scheduledAt,
          duration_minutes: params.durationMinutes,
          notes: params.notes ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data as PTSession;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pt-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["pt-session-dates"] });
      queryClient.invalidateQueries({ queryKey: ["pt-sessions-today"] });
      queryClient.invalidateQueries({ queryKey: ["client-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

// ─── PT: update session status (complete / cancel) ────────────────────────────

export function useUpdateSessionStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionId,
      status,
      cancellationReason,
    }: {
      sessionId: string;
      status: PTSessionStatus;
      cancellationReason?: string;
    }) => {
      const payload: Record<string, unknown> = { status };
      if (status === "cancelled") {
        payload.cancellation_reason = cancellationReason ?? null;
        // Reset client_read_at so the client is re-notified about the cancellation
        payload.client_read_at = null;
      }
      const { error } = await supabase
        .from("pt_sessions")
        .update(payload)
        .eq("id", sessionId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pt-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["pt-session-dates"] });
      queryClient.invalidateQueries({ queryKey: ["pt-sessions-today"] });
      queryClient.invalidateQueries({ queryKey: ["pt-next-session"] });
      queryClient.invalidateQueries({ queryKey: ["client-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

// ─── PT: mark all sessions for a day as completed ─────────────────────────────

export function useCompleteAllForDay() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      ptId,
      dateISO,
    }: {
      ptId: string;
      dateISO: string;
    }) => {
      const { error } = await supabase
        .from("pt_sessions")
        .update({ status: "completed" })
        .eq("pt_id", ptId)
        .eq("status", "pending")
        .gte("scheduled_at", `${dateISO}T00:00:00.000Z`)
        .lte("scheduled_at", `${dateISO}T23:59:59.999Z`);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pt-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["pt-session-dates"] });
      queryClient.invalidateQueries({ queryKey: ["pt-sessions-today"] });
    },
  });
}

// ─── Client: session notifications ───────────────────────────────────────────

export function useClientSessionNotifications(clientId: string | undefined) {
  return useQuery({
    queryKey: ["client-sessions", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pt_sessions")
        .select("*, pt:profiles!pt_id(full_name)")
        .eq("client_id", clientId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ClientSessionNotification[];
    },
    enabled: !!clientId,
  });
}

// ─── Client: mark session as read ────────────────────────────────────────────

export function useMarkSessionRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { error } = await supabase
        .from("pt_sessions")
        .update({ client_read_at: new Date().toISOString() })
        .eq("id", sessionId)
        .is("client_read_at", null);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

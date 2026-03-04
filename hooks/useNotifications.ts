import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { ClientFile } from "@/types/database";

export interface PTNotification extends ClientFile {
  client: { full_name: string | null; email: string } | null;
}

export interface ClientNotification extends ClientFile {
  uploader: { full_name: string | null } | null;
}

/** Notifications for the PT: files uploaded by clients (uploaded_by != pt_id) */
export function usePTNotifications(ptId: string | undefined) {
  return useQuery({
    queryKey: ["notifications", ptId, "pt"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_files")
        .select("*, client:profiles!client_id(full_name, email)")
        .eq("pt_id", ptId!)
        .neq("uploaded_by", ptId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as PTNotification[];
    },
    enabled: !!ptId,
  });
}

/** Notifications for the client: files uploaded by PT (uploaded_by != client_id) */
export function useClientNotifications(clientId: string | undefined) {
  return useQuery({
    queryKey: ["notifications", clientId, "client"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_files")
        .select("*, uploader:profiles!uploaded_by(full_name)")
        .eq("client_id", clientId!)
        .neq("uploaded_by", clientId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ClientNotification[];
    },
    enabled: !!clientId,
  });
}

/** Human-readable relative time (e.g. "há 2 horas") */
export function timeAgo(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "agora mesmo";
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours} hora${hours !== 1 ? "s" : ""}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `há ${days} dia${days !== 1 ? "s" : ""}`;
  const weeks = Math.floor(days / 7);
  return `há ${weeks} semana${weeks !== 1 ? "s" : ""}`;
}

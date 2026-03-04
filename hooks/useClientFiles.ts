import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import * as DocumentPicker from "expo-document-picker";
import * as Crypto from "expo-crypto";
import type { ClientFile } from "@/types/database";

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useClientFiles(clientId: string | undefined) {
  return useQuery({
    queryKey: ["client-files", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_files")
        .select("*")
        .eq("client_id", clientId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ClientFile[];
    },
    enabled: !!clientId,
  });
}

// ─── Upload mutation ──────────────────────────────────────────────────────────

interface UploadFileParams {
  clientId: string;
  ptId: string;
  uploadedBy: string;
  /** If "client", uses path: client/{clientId}/{uuid}-{filename}
   *  If "pt", uses path: {ptId}/{clientId}/{uuid}-{filename} */
  uploaderRole: "pt" | "client";
  description?: string;
}

export function useUploadClientFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      clientId,
      ptId,
      uploadedBy,
      uploaderRole,
      description,
    }: UploadFileParams) => {
      // 1. Pick document
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return null;

      const asset = result.assets[0];
      const uuid = Crypto.randomUUID();
      const safeFilename = asset.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      // 2. Build storage path
      const storagePath =
        uploaderRole === "pt"
          ? `${ptId}/${clientId}/${uuid}-${safeFilename}`
          : `client/${clientId}/${uuid}-${safeFilename}`;

      // 3. Read file as blob — works universally on web, iOS and Android
      const response = await fetch(asset.uri);
      const blob = await response.blob();

      // 4. Upload to storage
      const { error: uploadError } = await supabase.storage
        .from("client-docs")
        .upload(storagePath, blob, {
          contentType: asset.mimeType ?? "application/octet-stream",
          upsert: false,
        });
      if (uploadError) throw uploadError;

      // 5. Insert metadata row
      const { error: dbError } = await supabase.from("client_files").insert({
        client_id: clientId,
        pt_id: ptId,
        storage_path: storagePath,
        filename: asset.name,
        mime_type: asset.mimeType ?? "application/octet-stream",
        file_size: asset.size ?? null,
        description: description ?? null,
        uploaded_by: uploadedBy,
      });
      if (dbError) throw dbError;

      return storagePath;
    },
    onSuccess: (_, vars) => {
      if (!vars) return;
      queryClient.invalidateQueries({
        queryKey: ["client-files", vars.clientId],
      });
    },
  });
}

// ─── Delete mutation ──────────────────────────────────────────────────────────

export function useDeleteClientFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: ClientFile) => {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from("client-docs")
        .remove([file.storage_path]);
      if (storageError) throw storageError;

      // Delete metadata row
      const { error: dbError } = await supabase
        .from("client_files")
        .delete()
        .eq("id", file.id);
      if (dbError) throw dbError;
    },
    onSuccess: (_, file) => {
      queryClient.invalidateQueries({
        queryKey: ["client-files", file.client_id],
      });
    },
  });
}

// ─── Mark file as read ────────────────────────────────────────────────────────

export function useMarkFileRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (fileId: string) => {
      const { error } = await supabase
        .from("client_files")
        .update({ read_at: new Date().toISOString() })
        .eq("id", fileId)
        .is("read_at", null); // no-op if already read
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-files"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

// ─── Unread count (for tab badge) ─────────────────────────────────────────────

export function useUnreadCount(
  userId: string | undefined,
  role: "pt" | "client"
) {
  return useQuery({
    queryKey: ["notifications", "count", userId, role],
    queryFn: async () => {
      if (role === "pt") {
        const { count } = await supabase
          .from("client_files")
          .select("id", { count: "exact", head: true })
          .is("read_at", null)
          .neq("uploaded_by", userId!)
          .eq("pt_id", userId!);
        return count ?? 0;
      } else {
        // Client: unread files from PT + unread session notifications
        const [filesRes, sessionsRes] = await Promise.all([
          supabase
            .from("client_files")
            .select("id", { count: "exact", head: true })
            .is("read_at", null)
            .neq("uploaded_by", userId!)
            .eq("client_id", userId!),
          supabase
            .from("pt_sessions")
            .select("id", { count: "exact", head: true })
            .is("client_read_at", null)
            .eq("client_id", userId!),
        ]);
        return (filesRes.count ?? 0) + (sessionsRes.count ?? 0);
      }
    },
    enabled: !!userId,
    refetchInterval: 30_000,
  });
}

// ─── Open file helper ─────────────────────────────────────────────────────────

export async function openClientFile(
  file: ClientFile,
  onOpen?: () => void
): Promise<void> {
  const { data, error } = await supabase.storage
    .from("client-docs")
    .createSignedUrl(file.storage_path, 3600);
  if (error || !data?.signedUrl) throw error ?? new Error("URL não disponível");

  const { Linking } = await import("react-native");
  await Linking.openURL(data.signedUrl);
  onOpen?.();
}

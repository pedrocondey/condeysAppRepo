import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import type { UserRole } from "@/types/database";

function generateToken(length = 32): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let token = "";
  for (let i = 0; i < length; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return token;
}

interface CreateInvitationParams {
  email: string;
  role: UserRole;
  ptId?: string | null;
}

export function useCreateInvitation() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, role, ptId }: CreateInvitationParams) => {
      if (!profile) throw new Error("Sessão não encontrada.");

      const token = generateToken();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

      const { data, error } = await supabase
        .from("invitations")
        .insert({
          email: email.trim().toLowerCase(),
          role,
          token,
          invited_by: profile.id,
          pt_id: ptId ?? null,
          status: "pending",
          expires_at: expiresAt.toISOString(),
        })
        .select()
        .single();

      if (error) {
        if (error.code === "23505") {
          throw new Error("Já existe um convite pendente para este email.");
        }
        throw error;
      }

      return {
        invitation: data,
        token,
        registerUrl: `/(auth)/register?token=${token}`,
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      queryClient.invalidateQueries({ queryKey: ["pt-stats"] });
    },
  });
}

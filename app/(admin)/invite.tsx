import { View, Text, ScrollView, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Invitation } from "@/types/database";
import { Mail, Clock } from "lucide-react-native";

export default function InviteScreen() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);

  const { data: invitations, isLoading } = useQuery({
    queryKey: ["invitations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invitations")
        .select("*")
        .eq("role", "personal_trainer")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Invitation[];
    },
  });

  const sendInvite = useMutation({
    mutationFn: async (email: string) => {
      const token = Math.random().toString(36).substring(2, 18);
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const { error } = await supabase.from("invitations").insert({
        email,
        role: "personal_trainer",
        token,
        invited_by: profile!.id,
        pt_id: null,
        status: "pending",
        expires_at: expiresAt.toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      setEmail("");
      Alert.alert("Convite enviado", `Convite enviado para ${email}.`);
    },
    onError: (err: any) => {
      Alert.alert("Erro", err.message ?? "Não foi possível enviar o convite.");
    },
  });

  function handleSendInvite() {
    if (!email.includes("@")) {
      setEmailError("Insere um email válido.");
      return;
    }
    setEmailError(null);
    sendInvite.mutate(email);
  }

  const statusLabel: Record<string, "default" | "success" | "warning" | "error"> = {
    pending: "warning",
    accepted: "success",
    expired: "error",
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="py-6">
          <Text className="text-text-primary text-2xl font-bold">
            Convidar PT
          </Text>
          <Text className="text-text-secondary text-sm mt-1">
            Envia um convite por email para um novo personal trainer.
          </Text>
        </View>

        {/* Invite Form */}
        <Card className="mb-6">
          <View className="gap-4">
            <Input
              label="Email do Personal Trainer"
              placeholder="pt@exemplo.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              error={emailError ?? undefined}
            />
            <Button
              onPress={handleSendInvite}
              loading={sendInvite.isPending}
              fullWidth
            >
              Enviar Convite
            </Button>
          </View>
        </Card>

        {/* Invitations List */}
        <Text className="text-text-secondary text-sm font-semibold uppercase tracking-wider mb-3">
          Convites enviados
        </Text>
        <View className="gap-3 pb-8">
          {isLoading && (
            <Text className="text-text-muted text-center py-4">
              A carregar...
            </Text>
          )}
          {invitations?.map((inv) => (
            <Card key={inv.id} elevated>
              <View className="flex-row items-center gap-3">
                <View className="w-9 h-9 bg-surface-border rounded-xl items-center justify-center">
                  <Mail color="#606060" size={16} />
                </View>
                <View className="flex-1">
                  <Text className="text-text-primary font-medium" numberOfLines={1}>
                    {inv.email}
                  </Text>
                  <View className="flex-row items-center gap-1.5 mt-0.5">
                    <Clock color="#606060" size={11} />
                    <Text className="text-text-muted text-xs">
                      {new Date(inv.created_at).toLocaleDateString("pt-PT")}
                    </Text>
                  </View>
                </View>
                <Badge
                  label={inv.status}
                  variant={statusLabel[inv.status] ?? "default"}
                />
              </View>
            </Card>
          ))}
          {!isLoading && (!invitations || invitations.length === 0) && (
            <Text className="text-text-muted text-center py-6">
              Nenhum convite enviado ainda.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

import { View, Text, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react-native";

export default function CreateClientScreen() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const inviteClient = useMutation({
    mutationFn: async () => {
      // Send invitation with role "client" linked to this PT
      const token = Math.random().toString(36).substring(2, 18);
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const { error } = await supabase.from("invitations").insert({
        email: email.trim(),
        role: "client",
        token,
        invited_by: profile!.id,
        pt_id: profile!.id,
        status: "pending",
        expires_at: expiresAt.toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      Alert.alert(
        "Convite enviado",
        `O cliente ${fullName} receberá um email para criar a conta.`,
        [{ text: "OK", onPress: () => router.back() }]
      );
    },
    onError: (err: any) => {
      Alert.alert("Erro", err.message ?? "Não foi possível enviar o convite.");
    },
  });

  function validate() {
    const newErrors: Record<string, string> = {};
    if (!fullName.trim()) newErrors.fullName = "O nome é obrigatório.";
    if (!email.includes("@")) newErrors.email = "Insere um email válido.";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit() {
    if (validate()) inviteClient.mutate();
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-5 pt-4 pb-2 flex-row items-center gap-3">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <ArrowLeft color="#fff" size={22} />
        </TouchableOpacity>
        <Text className="text-text-primary text-xl font-bold">
          Novo Cliente
        </Text>
      </View>

      <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false}>
        <View className="gap-5 py-4 pb-10">
          <Text className="text-text-secondary text-sm">
            Preenche os dados do cliente. Será enviado um email de convite para
            que o cliente crie a sua conta.
          </Text>

          <Input
            label="Nome completo *"
            placeholder="João Silva"
            value={fullName}
            onChangeText={setFullName}
            error={errors.fullName}
          />

          <Input
            label="Email *"
            placeholder="cliente@exemplo.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            error={errors.email}
          />

          <Button
            onPress={handleSubmit}
            loading={inviteClient.isPending}
            fullWidth
          >
            Enviar Convite
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useState, useEffect } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabase";

export default function RegisterScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Invitation state
  const [invitationLoading, setInvitationLoading] = useState(!!token);
  const [invitationRole, setInvitationRole] = useState<string | null>(null);
  const [invitationError, setInvitationError] = useState<string | null>(null);

  // Pre-fill email from invitation
  useEffect(() => {
    if (!token) return;

    (async () => {
      const { data, error } = await supabase
        .from("invitations")
        .select("email, role, status, expires_at")
        .eq("token", token)
        .single();

      setInvitationLoading(false);

      if (error || !data) {
        setInvitationError("Convite não encontrado.");
        return;
      }
      if (data.status !== "pending") {
        setInvitationError("Este convite já foi utilizado.");
        return;
      }
      if (new Date(data.expires_at) < new Date()) {
        setInvitationError("Este convite expirou.");
        return;
      }

      setEmail(data.email);
      setInvitationRole(data.role);
    })();
  }, [token]);

  async function handleRegister() {
    if (!fullName || !email || !password || !confirmPassword) {
      setError("Preenche todos os campos.");
      return;
    }
    if (password !== confirmPassword) {
      setError("As passwords não coincidem.");
      return;
    }
    if (password.length < 8) {
      setError("A password deve ter pelo menos 8 caracteres.");
      return;
    }
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          invitation_token: token ?? null,
        },
      },
    });

    setLoading(false);
    if (error) {
      setError(error.message);
    } else {
      router.replace("/");
    }
  }

  const roleLabel =
    invitationRole === "personal_trainer"
      ? "Personal Trainer"
      : invitationRole === "client"
      ? "Cliente"
      : null;

  // Loading invitation data
  if (invitationLoading) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator size="large" color="#FF5A00" />
        <Text className="text-text-muted mt-4">A verificar convite...</Text>
      </View>
    );
  }

  // Invalid invitation
  if (token && invitationError) {
    return (
      <View className="flex-1 bg-background items-center justify-center px-6">
        <View className="bg-error/10 border border-error/30 rounded-2xl p-6 w-full">
          <Text className="text-error font-semibold text-lg mb-2">
            Convite inválido
          </Text>
          <Text className="text-text-secondary text-sm mb-4">
            {invitationError}
          </Text>
          <Button
            onPress={() => router.replace("/(auth)/login")}
            variant="secondary"
            fullWidth
          >
            Voltar ao login
          </Button>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-background"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-1 px-6 justify-center gap-10">
          {/* Header */}
          <View className="gap-2">
            <Text className="text-white text-3xl font-bold tracking-tight">
              Criar conta
            </Text>
            <Text className="text-text-secondary text-base">
              {token
                ? "Completa o teu registo a partir do convite."
                : "Preenche os teus dados para começar."}
            </Text>
            {!!roleLabel && (
              <View className="bg-primary/10 border border-primary/30 rounded-xl px-3 py-2 self-start mt-1">
                <Text className="text-primary text-sm font-medium">
                  Registo como {roleLabel}
                </Text>
              </View>
            )}
          </View>

          {/* Form */}
          <View className="gap-4">
            <Input
              label="Nome completo"
              placeholder="João Silva"
              value={fullName}
              onChangeText={setFullName}
              autoComplete="name"
            />
            <Input
              label="Email"
              placeholder="o-teu@email.com"
              value={email}
              onChangeText={token ? undefined : setEmail}
              keyboardType="email-address"
              autoComplete="email"
              editable={!token}
            />
            <Input
              label="Password"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <Input
              label="Confirmar password"
              placeholder="Repete a password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />

            {!!error && (
              <Text className="text-error text-sm text-center">{error}</Text>
            )}

            <Button onPress={handleRegister} loading={loading} fullWidth>
              Criar conta
            </Button>
          </View>

          {/* Footer */}
          <View className="items-center">
            <Text className="text-text-muted text-sm">
              Já tens conta?{" "}
              <Text
                className="text-primary font-semibold"
                onPress={() => router.push("/(auth)/login")}
              >
                Entrar
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

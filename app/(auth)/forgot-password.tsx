import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Image,
} from "react-native";
import { router } from "expo-router";
import { useState } from "react";
import { ArrowLeft } from "lucide-react-native";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/context/ThemeContext";

export default function ForgotPasswordScreen() {
  const { isDark } = useTheme();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const iconColor = isDark ? "#FFFFFF" : "#111111";

  async function handleReset() {
    if (!email) {
      setError("Por favor, insere o teu email.");
      return;
    }

    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(email);

    setLoading(false);

    if (error) {
      setError("Não foi possível enviar o email. Tenta novamente.");
    } else {
      setSent(true);
    }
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
        <View className="flex-1 px-6 justify-center gap-8">
          {/* Back button */}
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ position: "absolute", top: 60, left: 24 }}
            className="p-1"
          >
            <ArrowLeft color={iconColor} size={24} />
          </TouchableOpacity>

          {/* Logo */}
          <View className="items-center mb-2">
            <Image
              source={require("@/assets/images/WhatsApp Image 2026-02-25 at 18.41.34 (1).jpeg")}
              style={{
                width: 180,
                height: 50,
                // @ts-ignore — RN 0.76 experimental filter
                experimental_filter: isDark ? [{ invert: 1 }] : [],
              }}
              resizeMode="contain"
            />
          </View>

          {/* Title */}
          <View className="gap-2 items-center">
            <Text className="text-text-primary text-xl font-bold">
              Recuperar Password
            </Text>
            <Text className="text-text-secondary text-sm text-center px-4">
              Insere o teu email e enviaremos instruções para redefinir a tua password.
            </Text>
          </View>

          {sent ? (
            /* Success state */
            <View className="gap-4 items-center">
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: "#22C55E20",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 28 }}>✓</Text>
              </View>
              <Text className="text-text-primary text-base font-semibold text-center">
                Email enviado!
              </Text>
              <Text className="text-text-secondary text-sm text-center px-4">
                Verifica a tua caixa de correio (e spam) para o link de recuperação.
              </Text>
              <Button onPress={() => router.back()} fullWidth>
                Voltar ao Login
              </Button>
            </View>
          ) : (
            /* Form */
            <View className="gap-4">
              <Input
                label="Email"
                placeholder="o-teu@email.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
              />

              {error && (
                <Text className="text-error text-sm text-center">{error}</Text>
              )}

              <Button onPress={handleReset} loading={loading} fullWidth>
                Enviar Email
              </Button>
            </View>
          )}

          {/* Footer */}
          {!sent && (
            <View className="items-center">
              <TouchableOpacity onPress={() => router.back()}>
                <Text className="text-text-muted text-sm">
                  Voltar ao{" "}
                  <Text className="text-primary font-semibold">Login</Text>
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

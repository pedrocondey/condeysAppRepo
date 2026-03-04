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
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/context/ThemeContext";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { isDark } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    if (!email || !password) {
      setError("Preenche o email e a password.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      setError("Email ou password incorretos.");
    } else {
      router.replace("/");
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
          {/* Logo */}
          <View className="items-center mb-2">
            <Image
              source={require("@/assets/images/WhatsApp Image 2026-02-25 at 18.41.34 (1).jpeg")}
              style={{
                width: 200,
                height: 55,
                // @ts-ignore — RN 0.76 experimental filter
                experimental_filter: isDark ? [{ invert: 1 }] : [],
              }}
              resizeMode="contain"
            />
            <Text className="text-text-secondary text-base mt-5">
              Bem-vindo de volta.
            </Text>
          </View>

          {/* Form */}
          <View className="gap-4">
            <Input
              label="Email"
              placeholder="o-teu@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoComplete="email"
            />
            <View>
              <Input
                label="Password"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="current-password"
              />
              <TouchableOpacity
                onPress={() => router.push("/(auth)/forgot-password")}
                className="mt-2 self-end"
              >
                <Text className="text-primary text-sm font-semibold">
                  Esqueceu-se da password?
                </Text>
              </TouchableOpacity>
            </View>

            {error && (
              <Text className="text-error text-sm text-center">{error}</Text>
            )}

            <Button onPress={handleLogin} loading={loading} fullWidth>
              Entrar
            </Button>
          </View>

          {/* Footer */}
          <View className="items-center">
            <Text className="text-text-muted text-sm">
              Ainda não tens conta?{" "}
              <Text
                className="text-primary font-semibold"
                onPress={() => router.push("/(auth)/register")}
              >
                Regista-te
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

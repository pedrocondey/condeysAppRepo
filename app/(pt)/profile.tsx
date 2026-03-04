import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/context/ThemeContext";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";
import { Moon, Sun, LogOut, User, Lock } from "lucide-react-native";

export default function ProfileScreen() {
  const { profile, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const queryClient = useQueryClient();

  // Personal info
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [savingInfo, setSavingInfo] = useState(false);

  // Password
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  async function handleSaveInfo() {
    const trimmed = fullName.trim();
    if (!trimmed) {
      Alert.alert("Erro", "O nome não pode estar vazio.");
      return;
    }
    setSavingInfo(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: trimmed })
      .eq("id", profile!.id);
    setSavingInfo(false);
    if (error) {
      Alert.alert("Erro", "Não foi possível guardar as alterações.");
    } else {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      Alert.alert("Sucesso", "Nome atualizado com sucesso.");
    }
  }

  async function handleChangePassword() {
    if (newPassword.length < 8) {
      Alert.alert("Erro", "A password deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Erro", "As passwords não coincidem.");
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) {
      Alert.alert("Erro", "Não foi possível alterar a password.");
    } else {
      setNewPassword("");
      setConfirmPassword("");
      Alert.alert("Sucesso", "Password alterada com sucesso.");
    }
  }

  async function handleSignOut() {
    await signOut();
    router.replace("/(auth)/login");
  }

  const sectionLabel = (label: string) => (
    <Text className="text-text-muted text-xs font-semibold uppercase tracking-widest mb-3">
      {label}
    </Text>
  );

  const inputStyle = {
    color: isDark ? "#FFFFFF" : "#111111",
  } as const;

  const inputBg = "bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5 text-base";

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Page title */}
        <View className="pt-6 pb-6">
          <Text className="text-text-primary text-2xl font-bold">Perfil</Text>
          <Text className="text-text-muted text-sm mt-0.5">
            Gere as tuas informações e preferências
          </Text>
        </View>

        {/* ── Secção 1: Informações pessoais ─────────────────────────────── */}
        <View className="mb-6">
          {sectionLabel("Informações pessoais")}
          <Card elevated>
            <View className="gap-4">
              <View className="flex-row items-center gap-3 mb-1">
                <View className="w-9 h-9 bg-primary/20 rounded-xl items-center justify-center">
                  <User color="#FF5A00" size={18} />
                </View>
                <Text className="text-text-primary font-semibold">
                  Dados pessoais
                </Text>
              </View>

              {/* Full name */}
              <View>
                <Text className="text-text-muted text-xs mb-1.5">Nome</Text>
                <TextInput
                  className={inputBg}
                  style={inputStyle}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="O teu nome"
                  placeholderTextColor="#606060"
                  autoCapitalize="words"
                />
              </View>

              {/* Email (read-only) */}
              <View>
                <Text className="text-text-muted text-xs mb-1.5">Email</Text>
                <View className="bg-surface border border-surface-border rounded-2xl px-4 py-3.5">
                  <Text className="text-text-secondary text-base">
                    {profile?.email ?? "—"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleSaveInfo}
                disabled={savingInfo}
                className="bg-primary rounded-2xl py-3.5 items-center"
                style={{ opacity: savingInfo ? 0.6 : 1 }}
              >
                <Text className="text-white font-semibold text-base">
                  {savingInfo ? "A guardar..." : "Guardar alterações"}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        </View>

        {/* ── Secção 2: Segurança ─────────────────────────────────────────── */}
        <View className="mb-6">
          {sectionLabel("Segurança")}
          <Card elevated>
            <View className="gap-4">
              <View className="flex-row items-center gap-3 mb-1">
                <View className="w-9 h-9 bg-primary/20 rounded-xl items-center justify-center">
                  <Lock color="#FF5A00" size={18} />
                </View>
                <Text className="text-text-primary font-semibold">
                  Alterar password
                </Text>
              </View>

              <View>
                <Text className="text-text-muted text-xs mb-1.5">
                  Nova password
                </Text>
                <TextInput
                  className={inputBg}
                  style={inputStyle}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Mínimo 8 caracteres"
                  placeholderTextColor="#606060"
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>

              <View>
                <Text className="text-text-muted text-xs mb-1.5">
                  Confirmar password
                </Text>
                <TextInput
                  className={inputBg}
                  style={inputStyle}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Repete a nova password"
                  placeholderTextColor="#606060"
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity
                onPress={handleChangePassword}
                disabled={savingPassword || !newPassword || !confirmPassword}
                className="bg-primary rounded-2xl py-3.5 items-center"
                style={{
                  opacity:
                    savingPassword || !newPassword || !confirmPassword ? 0.5 : 1,
                }}
              >
                <Text className="text-white font-semibold text-base">
                  {savingPassword ? "A alterar..." : "Alterar password"}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        </View>

        {/* ── Secção 3: Aparência ─────────────────────────────────────────── */}
        <View className="mb-6">
          {sectionLabel("Aparência")}
          <Card elevated>
            <View className="flex-row gap-3">
              {/* Dark */}
              <TouchableOpacity
                onPress={() => { if (!isDark) toggleTheme(); }}
                className="flex-1 rounded-2xl py-3.5 items-center gap-1.5"
                style={{
                  backgroundColor: isDark
                    ? "#FF5A00"
                    : "transparent",
                  borderWidth: isDark ? 0 : 1,
                  borderColor: isDark ? undefined : "#2E2E2E",
                }}
              >
                <Moon
                  color={isDark ? "#FFFFFF" : "#606060"}
                  size={18}
                />
                <Text
                  style={{
                    color: isDark ? "#FFFFFF" : "#606060",
                    fontWeight: "600",
                    fontSize: 13,
                  }}
                >
                  Escuro
                </Text>
              </TouchableOpacity>

              {/* Light */}
              <TouchableOpacity
                onPress={() => { if (isDark) toggleTheme(); }}
                className="flex-1 rounded-2xl py-3.5 items-center gap-1.5"
                style={{
                  backgroundColor: !isDark
                    ? "#FF5A00"
                    : "transparent",
                  borderWidth: !isDark ? 0 : 1,
                  borderColor: !isDark ? undefined : "#2E2E2E",
                }}
              >
                <Sun
                  color={!isDark ? "#FFFFFF" : "#606060"}
                  size={18}
                />
                <Text
                  style={{
                    color: !isDark ? "#FFFFFF" : "#606060",
                    fontWeight: "600",
                    fontSize: 13,
                  }}
                >
                  Claro
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        </View>

        {/* ── Secção 4: Conta ─────────────────────────────────────────────── */}
        <View className="mb-10">
          {sectionLabel("Conta")}
          <TouchableOpacity
            onPress={handleSignOut}
            className="bg-error/10 border border-error/30 rounded-2xl py-4 flex-row items-center justify-center gap-2"
          >
            <LogOut color="#EF4444" size={18} />
            <Text className="text-error font-semibold text-base">
              Terminar sessão
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

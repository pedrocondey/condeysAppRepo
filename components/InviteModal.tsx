import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useCreateInvitation } from "@/hooks/useInvite";
import { X, ChevronDown, Copy, Link2, Check } from "lucide-react-native";
import * as Clipboard from "expo-clipboard";
import type { UserRole } from "@/types/database";

interface InviteModalProps {
  visible: boolean;
  onClose: () => void;
  /** Allow selecting role (admin only) */
  allowRoleSelect?: boolean;
  /** Allow selecting PT (admin only, for client invites) */
  allowPtSelect?: boolean;
  /** Auto-assign this PT id (for PT self-invites) */
  defaultPtId?: string;
  /** Force a specific role */
  defaultRole?: UserRole;
}

export function InviteModal({
  visible,
  onClose,
  allowRoleSelect = false,
  allowPtSelect = false,
  defaultPtId,
  defaultRole,
}: InviteModalProps) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    defaultRole ?? "client"
  );
  const [selectedPtId, setSelectedPtId] = useState<string | null>(
    defaultPtId ?? null
  );
  const [selectedPtName, setSelectedPtName] = useState("");
  const [showPtPicker, setShowPtPicker] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [successData, setSuccessData] = useState<{
    token: string;
    registerUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const createInvitation = useCreateInvitation();

  // Fetch PTs for selector (only when admin inviting clients)
  const { data: pts } = useQuery({
    queryKey: ["pts-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("role", "personal_trainer")
        .order("full_name");
      if (error) throw error;
      return data ?? [];
    },
    enabled: visible && allowPtSelect && selectedRole === "client",
  });

  function handleSubmit() {
    if (!email.includes("@")) {
      setEmailError("Insere um email válido.");
      return;
    }
    if (allowPtSelect && selectedRole === "client" && !selectedPtId) {
      setInviteError("Seleciona um Personal Trainer.");
      return;
    }
    setEmailError("");
    setInviteError("");

    createInvitation.mutate(
      {
        email,
        role: selectedRole,
        ptId: selectedRole === "client" ? (selectedPtId ?? defaultPtId) : null,
      },
      {
        onSuccess: (data) => {
          setSuccessData({
            token: data.token,
            registerUrl: data.registerUrl,
          });
        },
        onError: (err: any) => {
          setInviteError(
            err.message ?? "Não foi possível criar o convite."
          );
        },
      }
    );
  }

  function handleClose() {
    setEmail("");
    setEmailError("");
    setSelectedRole(defaultRole ?? "client");
    setSelectedPtId(defaultPtId ?? null);
    setSelectedPtName("");
    setInviteError("");
    setSuccessData(null);
    setCopied(false);
    onClose();
  }

  async function handleCopyLink() {
    if (!successData) return;
    await Clipboard.setStringAsync(successData.registerUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const modalTitle = defaultRole === "personal_trainer"
    ? "Registar Personal Trainer"
    : allowRoleSelect
    ? "Criar Convite"
    : "Convidar Cliente";

  return (
    <>
      <Modal
        visible={visible && !showPtPicker}
        animationType="slide"
        transparent
        onRequestClose={handleClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <View className="flex-1 justify-end">
            <View className="bg-surface rounded-t-3xl border-t border-surface-border p-6 pb-10">
              {/* Header */}
              <View className="flex-row items-center justify-between mb-6">
                <Text className="text-text-primary text-xl font-bold">
                  {modalTitle}
                </Text>
                <TouchableOpacity onPress={handleClose} className="p-1">
                  <X color="#606060" size={22} />
                </TouchableOpacity>
              </View>

              {/* Success State */}
              {successData ? (
                <View className="gap-4">
                  <View className="bg-success/10 border border-success/30 rounded-2xl p-4">
                    <Text className="text-success font-semibold mb-1">
                      Convite criado com sucesso!
                    </Text>
                    <Text className="text-text-secondary text-sm">
                      Partilha o link abaixo com{" "}
                      {selectedRole === "personal_trainer"
                        ? "o personal trainer"
                        : "o teu cliente"}
                      :
                    </Text>
                  </View>

                  <View className="bg-surface-elevated border border-surface-border rounded-2xl p-4">
                    <Text className="text-text-muted text-xs uppercase tracking-wider mb-2">
                      Link de registo
                    </Text>
                    <View className="flex-row items-center gap-3">
                      <Link2 color="#606060" size={16} />
                      <Text
                        className="text-text-primary text-sm flex-1"
                        numberOfLines={2}
                      >
                        {successData.registerUrl}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={handleCopyLink}
                    className={`flex-row items-center justify-center gap-2 py-3.5 rounded-2xl ${
                      copied ? "bg-success/20" : "bg-primary"
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check color="#22C55E" size={18} />
                        <Text className="text-success font-semibold">
                          Copiado!
                        </Text>
                      </>
                    ) : (
                      <>
                        <Copy color="#fff" size={18} />
                        <Text className="text-white font-semibold">
                          Copiar Link
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <Text className="text-text-muted text-xs text-center">
                    O convite expira em 7 dias.
                  </Text>

                  <Button onPress={handleClose} variant="secondary" fullWidth>
                    Fechar
                  </Button>
                </View>
              ) : (
                /* Form State */
                <View className="gap-4">
                  {/* Role Selector (admin only) */}
                  {allowRoleSelect && !defaultRole && (
                    <View>
                      <Text className="text-text-secondary text-sm font-medium mb-2">
                        Tipo de conta
                      </Text>
                      <View className="flex-row gap-2">
                        <TouchableOpacity
                          onPress={() => setSelectedRole("client")}
                          className={`flex-1 py-3 rounded-2xl items-center border ${
                            selectedRole === "client"
                              ? "bg-primary/10 border-primary/40"
                              : "bg-surface-elevated border-surface-border"
                          }`}
                        >
                          <Text
                            className={
                              selectedRole === "client"
                                ? "text-primary font-semibold"
                                : "text-text-secondary"
                            }
                          >
                            Cliente
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setSelectedRole("personal_trainer")}
                          className={`flex-1 py-3 rounded-2xl items-center border ${
                            selectedRole === "personal_trainer"
                              ? "bg-primary/10 border-primary/40"
                              : "bg-surface-elevated border-surface-border"
                          }`}
                        >
                          <Text
                            className={
                              selectedRole === "personal_trainer"
                                ? "text-primary font-semibold"
                                : "text-text-secondary"
                            }
                          >
                            Personal Trainer
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {/* PT Selector (admin inviting client) */}
                  {allowPtSelect && selectedRole === "client" && (
                    <View>
                      <Text className="text-text-secondary text-sm font-medium mb-1.5">
                        Personal Trainer *
                      </Text>
                      <TouchableOpacity
                        onPress={() => setShowPtPicker(true)}
                        className="flex-row items-center justify-between bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3.5"
                      >
                        <Text
                          className={
                            selectedPtId
                              ? "text-text-primary"
                              : "text-text-muted"
                          }
                        >
                          {selectedPtId
                            ? selectedPtName
                            : "Selecionar PT..."}
                        </Text>
                        <ChevronDown color="#606060" size={18} />
                      </TouchableOpacity>
                    </View>
                  )}

                  <Input
                    label="Email *"
                    placeholder="email@exemplo.com"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    error={emailError}
                  />

                  {!!inviteError && (
                    <View className="bg-error/10 border border-error/30 rounded-2xl px-4 py-3">
                      <Text className="text-error text-sm">{inviteError}</Text>
                    </View>
                  )}

                  <Button
                    onPress={handleSubmit}
                    loading={createInvitation.isPending}
                    fullWidth
                  >
                    Enviar Convite
                  </Button>
                </View>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* PT Picker Sub-Modal */}
      <Modal
        visible={showPtPicker}
        animationType="slide"
        transparent
        onRequestClose={() => setShowPtPicker(false)}
      >
        <View className="flex-1 justify-end">
          <View className="bg-surface rounded-t-3xl border-t border-surface-border p-6 pb-10">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-text-primary text-xl font-bold">
                Selecionar PT
              </Text>
              <TouchableOpacity
                onPress={() => setShowPtPicker(false)}
                className="p-1"
              >
                <X color="#606060" size={22} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 320 }}
            >
              {!pts || pts.length === 0 ? (
                <Text className="text-text-muted text-center py-6">
                  Nenhum Personal Trainer encontrado.
                </Text>
              ) : (
                <View className="gap-2">
                  {pts.map((pt) => (
                    <TouchableOpacity
                      key={pt.id}
                      onPress={() => {
                        setSelectedPtId(pt.id);
                        setSelectedPtName(pt.full_name ?? pt.id);
                        setShowPtPicker(false);
                      }}
                      className={`flex-row items-center justify-between px-4 py-3.5 rounded-2xl border ${
                        selectedPtId === pt.id
                          ? "bg-primary/10 border-primary/40"
                          : "bg-surface-elevated border-surface-border"
                      }`}
                    >
                      <Text
                        className={
                          selectedPtId === pt.id
                            ? "text-primary font-semibold"
                            : "text-text-primary"
                        }
                      >
                        {pt.full_name ?? "PT sem nome"}
                      </Text>
                      {selectedPtId === pt.id && (
                        <View className="w-2 h-2 rounded-full bg-primary" />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

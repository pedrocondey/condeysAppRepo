import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useState } from "react";
import { X, Upload, FileText, Check } from "lucide-react-native";
import { useUploadClientFile } from "@/hooks/useClientFiles";

interface ClientFileUploadSheetProps {
  visible: boolean;
  onClose: () => void;
  clientId: string;
  ptId: string;
  uploadedBy: string;
  uploaderRole: "pt" | "client";
  /** Optional title override */
  title?: string;
  /** Whether description is required */
  descriptionRequired?: boolean;
}

export function ClientFileUploadSheet({
  visible,
  onClose,
  clientId,
  ptId,
  uploadedBy,
  uploaderRole,
  title = "Enviar ficheiro",
  descriptionRequired = false,
}: ClientFileUploadSheetProps) {
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const uploadMutation = useUploadClientFile();

  function handleClose() {
    setDescription("");
    setError("");
    setDone(false);
    onClose();
  }

  async function handleUpload() {
    if (descriptionRequired && !description.trim()) {
      setError("A descrição é obrigatória.");
      return;
    }
    setError("");

    const result = await uploadMutation.mutateAsync(
      {
        clientId,
        ptId,
        uploadedBy,
        uploaderRole,
        description: description.trim() || undefined,
      },
      {
        onSuccess: (path) => {
          if (path !== null) {
            setDone(true);
            setTimeout(() => {
              handleClose();
            }, 1500);
          }
        },
        onError: (err: any) => {
          setError(err.message ?? "Erro ao enviar ficheiro.");
        },
      }
    );
    // If user cancelled the picker, result is null — just close
    if (result === null) {
      handleClose();
    }
  }

  return (
    <Modal
      visible={visible}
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
                {title}
              </Text>
              <TouchableOpacity onPress={handleClose} className="p-1">
                <X color="#606060" size={22} />
              </TouchableOpacity>
            </View>

            {done ? (
              /* Success state */
              <View className="items-center gap-3 py-4">
                <View className="w-14 h-14 bg-success/10 border border-success/30 rounded-2xl items-center justify-center">
                  <Check color="#22C55E" size={28} />
                </View>
                <Text className="text-text-primary font-semibold">
                  Ficheiro enviado!
                </Text>
              </View>
            ) : (
              <View className="gap-4">
                {/* Info */}
                <View className="bg-surface-elevated border border-surface-border rounded-2xl p-4 flex-row items-start gap-3">
                  <FileText color="#606060" size={18} />
                  <Text className="text-text-secondary text-sm flex-1">
                    Seleciona um documento do teu dispositivo. Após escolheres o
                    ficheiro, podes adicionar uma descrição.
                  </Text>
                </View>

                {/* Description */}
                <View>
                  <Text className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1.5">
                    Descrição{descriptionRequired ? " *" : " (opcional)"}
                  </Text>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder="ex: Análises de sangue — Jan 2025"
                    placeholderTextColor="#606060"
                    multiline
                    numberOfLines={2}
                    className="bg-surface-elevated border border-surface-border rounded-2xl px-4 py-3 text-text-primary text-sm min-h-[60px]"
                    style={{ textAlignVertical: "top" }}
                  />
                </View>

                {!!error && (
                  <View className="bg-error/10 border border-error/30 rounded-2xl px-4 py-3">
                    <Text className="text-error text-sm">{error}</Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleUpload}
                  disabled={uploadMutation.isPending}
                  className={`flex-row items-center justify-center gap-2 bg-primary rounded-2xl py-3.5 ${
                    uploadMutation.isPending ? "opacity-60" : ""
                  }`}
                >
                  {uploadMutation.isPending ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Upload color="#fff" size={18} />
                      <Text className="text-white font-semibold">
                        Escolher ficheiro
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

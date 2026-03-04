import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { useState, useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X, FileText } from "lucide-react-native";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "@/lib/supabase";
import type { ClientFile } from "@/types/database";

const { width: SW, height: SH } = Dimensions.get("window");

interface Props {
  file: ClientFile | null;
  onClose: () => void;
}

export function FileViewerModal({ file, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isImage = !!file?.mime_type?.startsWith("image/");

  useEffect(() => {
    if (!file) {
      setSignedUrl(null);
      setErrorMsg(null);
      return;
    }

    setLoading(true);
    setSignedUrl(null);
    setErrorMsg(null);

    supabase.storage
      .from("client-docs")
      .createSignedUrl(file.storage_path, 3600)
      .then(({ data, error }) => {
        setLoading(false);
        if (error || !data?.signedUrl) {
          if (file.mime_type?.startsWith("image/")) {
            setErrorMsg("Não foi possível carregar a imagem.");
          } else {
            setErrorMsg("Não foi possível abrir o ficheiro.");
          }
          return;
        }

        if (!file.mime_type?.startsWith("image/")) {
          // PDFs and other docs: open in in-app browser (Safari/Chrome Custom Tabs)
          WebBrowser.openBrowserAsync(data.signedUrl, {
            presentationStyle:
              WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
          }).finally(onClose);
        } else {
          setSignedUrl(data.signedUrl);
        }
      });
  }, [file?.id]);

  // For non-images: modal is just a loader (closes itself once browser opens)
  // For images: full-screen image viewer
  return (
    <Modal
      visible={!!file}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: "#000000" }}>
        {/* Header */}
        <View
          style={{
            paddingTop: insets.top + 8,
            paddingHorizontal: 16,
            paddingBottom: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <TouchableOpacity
            onPress={onClose}
            style={{
              width: 36,
              height: 36,
              backgroundColor: "rgba(255,255,255,0.1)",
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X color="#FFFFFF" size={20} />
          </TouchableOpacity>
          <Text
            style={{
              flex: 1,
              color: "#FFFFFF",
              fontSize: 15,
              fontWeight: "600",
            }}
            numberOfLines={1}
          >
            {file?.filename ?? ""}
          </Text>
        </View>

        {/* Body */}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          {loading && (
            <View style={{ alignItems: "center", gap: 12 }}>
              <ActivityIndicator color="#FF5A00" size="large" />
              <Text style={{ color: "#606060", fontSize: 13 }}>
                {isImage ? "A carregar imagem..." : "A abrir ficheiro..."}
              </Text>
            </View>
          )}

          {!loading && errorMsg && (
            <View style={{ alignItems: "center", gap: 12, paddingHorizontal: 32 }}>
              <FileText color="#606060" size={48} />
              <Text style={{ color: "#A0A0A0", fontSize: 15, textAlign: "center" }}>
                {errorMsg}
              </Text>
              <TouchableOpacity
                onPress={onClose}
                style={{
                  marginTop: 8,
                  backgroundColor: "#252525",
                  borderRadius: 12,
                  paddingHorizontal: 20,
                  paddingVertical: 10,
                }}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "600" }}>Fechar</Text>
              </TouchableOpacity>
            </View>
          )}

          {!loading && signedUrl && isImage && (
            <Image
              source={{ uri: signedUrl }}
              style={{ width: SW, height: SH * 0.8 }}
              resizeMode="contain"
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

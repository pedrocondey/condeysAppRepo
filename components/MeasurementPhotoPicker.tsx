import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Modal,
  Platform,
  Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Camera, Image as ImageIcon, X } from "lucide-react-native";

export type PhotoAngle = "front" | "side" | "back";

export interface MeasurementPhotos {
  front: string | null; // local URI
  side: string | null;
  back: string | null;
}

const ANGLE_LABELS: Record<PhotoAngle, string> = {
  front: "Frente",
  side: "Lado",
  back: "Costas",
};

const ANGLES: PhotoAngle[] = ["front", "side", "back"];

interface PhotoSlotProps {
  angle: PhotoAngle;
  uri: string | null;
  onPick: (uri: string) => void;
  onRemove: () => void;
}

function PhotoSlot({ angle, uri, onPick, onRemove }: PhotoSlotProps) {
  async function pickFromLibrary() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permissão necessária",
        "Permite o acesso à galeria nas definições."
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: true,
      aspect: [3, 4],
    });
    if (!result.canceled && result.assets[0]) {
      onPick(result.assets[0].uri);
    }
  }

  async function pickFromCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permissão necessária",
        "Permite o acesso à câmara nas definições."
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: true,
      aspect: [3, 4],
    });
    if (!result.canceled && result.assets[0]) {
      onPick(result.assets[0].uri);
    }
  }

  function handlePress() {
    if (Platform.OS === "web") {
      // Web: only library picker
      pickFromLibrary();
      return;
    }
    Alert.alert("Adicionar foto", ANGLE_LABELS[angle], [
      { text: "Câmara", onPress: pickFromCamera },
      { text: "Galeria", onPress: pickFromLibrary },
      { text: "Cancelar", style: "cancel" },
    ]);
  }

  return (
    <View className="flex-1 items-center gap-2">
      <TouchableOpacity
        onPress={handlePress}
        className={`w-full aspect-[3/4] rounded-2xl overflow-hidden border-2 items-center justify-center ${
          uri
            ? "border-primary/40"
            : "border-dashed border-surface-border bg-surface-elevated"
        }`}
      >
        {uri ? (
          <>
            <Image
              source={{ uri }}
              className="w-full h-full"
              resizeMode="cover"
            />
            <TouchableOpacity
              onPress={onRemove}
              className="absolute top-1.5 right-1.5 bg-black/60 rounded-full p-1"
            >
              <X color="#fff" size={12} />
            </TouchableOpacity>
          </>
        ) : (
          <View className="items-center gap-2 p-3">
            <View className="w-10 h-10 bg-surface-border rounded-xl items-center justify-center">
              <Camera color="#606060" size={18} />
            </View>
            <Text className="text-text-muted text-xs text-center">
              Adicionar foto
            </Text>
          </View>
        )}
      </TouchableOpacity>
      <Text
        className={`text-xs font-semibold ${
          uri ? "text-primary" : "text-text-muted"
        }`}
      >
        {ANGLE_LABELS[angle]}
        {uri ? " ✓" : " *"}
      </Text>
    </View>
  );
}

interface MeasurementPhotoPickerProps {
  photos: MeasurementPhotos;
  onChange: (photos: MeasurementPhotos) => void;
}

export function MeasurementPhotoPicker({
  photos,
  onChange,
}: MeasurementPhotoPickerProps) {
  function setPhoto(angle: PhotoAngle, uri: string) {
    onChange({ ...photos, [angle]: uri });
  }

  function removePhoto(angle: PhotoAngle) {
    onChange({ ...photos, [angle]: null });
  }

  const allFilled =
    photos.front !== null && photos.side !== null && photos.back !== null;
  const filledCount = ANGLES.filter((a) => photos[a] !== null).length;

  return (
    <View>
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-text-primary font-semibold text-sm">
          Fotos de progresso
        </Text>
        <Text
          className={`text-xs font-semibold ${
            allFilled ? "text-primary" : "text-text-muted"
          }`}
        >
          {filledCount}/3{!allFilled && " — obrigatório"}
        </Text>
      </View>

      <View className="flex-row gap-3">
        {ANGLES.map((angle) => (
          <PhotoSlot
            key={angle}
            angle={angle}
            uri={photos[angle]}
            onPick={(uri) => setPhoto(angle, uri)}
            onRemove={() => removePhoto(angle)}
          />
        ))}
      </View>

      {!allFilled && (
        <Text className="text-text-muted text-xs mt-2.5 text-center">
          As 3 fotos são obrigatórias para registar medições
        </Text>
      )}
    </View>
  );
}

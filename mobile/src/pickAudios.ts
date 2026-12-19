import * as DocumentPicker from "expo-document-picker";
import { Alert } from "react-native";

export type PickedAudio = { uri: string; name: string; mimeType?: string | null };

export async function pickAudios(): Promise<PickedAudio[]> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["audio/*", "video/*"],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets) return [];
    return result.assets.map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? null }));
  } catch (e) {
    Alert.alert("Fichiers audio", (e as Error).message);
    return [];
  }
}

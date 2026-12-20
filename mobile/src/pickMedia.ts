import * as ImagePicker from "expo-image-picker";

export interface PickedMedia {
  uri: string;
  type?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  name?: string | null;
  existing?: boolean;
}

export async function pickMedia(multiple = true, selectionLimit = 10): Promise<PickedMedia[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? selectionLimit : 1,
    quality: 0.85,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) => ({
    uri: asset.uri,
    type: asset.type,
    mimeType: asset.mimeType,
    fileName: asset.fileName,
    name: asset.fileName ?? undefined,
  }));
}

export function isVideoAsset(asset: PickedMedia) {
  return asset.type === "video" || (asset.mimeType ?? "").startsWith("video/");
}

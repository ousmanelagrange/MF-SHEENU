import { useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { uploadImage, uploadMedia } from "../api";
import { RichTextEditor } from "../components/RichTextEditor";
import { s } from "../components/ui";
import { VideoPlayer } from "../components/VideoPlayer";
import { isVideoAsset, pickMedia, type PickedMedia } from "../pickMedia";
import { isQueued, send, tellQueued } from "../sync";
import type { Post } from "../social";
import { colors, fonts } from "../theme";

const KINDS: { value: Post["kind"]; label: string }[] = [
  { value: "post", label: "Publication" },
  { value: "announcement", label: "Annonce" },
  { value: "poll", label: "Sondage" },
];

const plain = (value: string) => value.replace(/[*_\n]/g, " ").trim();

export function ComposePostScreen({
  initialKind = "post",
  onDone,
}: {
  initialKind?: Post["kind"];
  onDone: (post: Post | null) => void;
}) {
  const [kind, setKind] = useState<Post["kind"]>(initialKind);
  const [text, setText] = useState("");
  const [media, setMedia] = useState<PickedMedia[]>([]);
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);

  const addMedia = async () => {
    const picked = await pickMedia(true, 10 - media.length);
    if (picked.length) setMedia((prev) => [...prev, ...picked].slice(0, 10));
  };

  const replaceMedia = async (index: number) => {
    const picked = await pickMedia(false, 1);
    if (picked[0]) setMedia((prev) => prev.map((asset, i) => (i === index ? picked[0] : asset)));
  };

  const upload = async (asset: PickedMedia) =>
    isVideoAsset(asset) ? (await uploadMedia(asset)).url : uploadImage(asset);

  const publish = async () => {
    if (!plain(text) && media.length === 0 && kind !== "poll") return;
    const pollOptions = kind === "poll" ? options.map((o) => o.trim()).filter(Boolean) : [];
    if (kind === "poll" && pollOptions.length < 2) {
      Alert.alert("Sondage", "Ajoutez au moins deux choix.");
      return;
    }
    setBusy(true);
    try {
      const urls: string[] = [];
      for (const asset of media) urls.push(await upload(asset));
      const r = await send<Post>("/posts", {
        method: "POST",
        body: { kind, text: plain(text), media: urls, person_ids: [], poll_options: pollOptions },
        label: "Publication sur le fil",
      });
      if (isQueued(r)) tellQueued();
      onDone(isQueued(r) ? null : r);
    } catch (e) {
      Alert.alert("Publication impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const canPublish = !!plain(text) || media.length > 0 || kind === "poll";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ flex: 1, alignSelf: "center", width: "100%", maxWidth: 720 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: colors.line,
          }}
        >
          <Pressable onPress={() => onDone(null)} hitSlop={8}>
            <Text style={{ fontFamily: fonts.ui, fontSize: 16, color: colors.indigo700 }}>Annuler</Text>
          </Pressable>
          <Text style={{ fontFamily: fonts.name, fontSize: 18, color: colors.indigo900 }}>Créer une publication</Text>
          <Pressable
            onPress={publish}
            disabled={busy || !canPublish}
            style={{
              backgroundColor: colors.indigo700,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 6,
              opacity: busy || !canPublish ? 0.45 : 1,
            }}
          >
            <Text style={{ fontFamily: fonts.uiSemi, color: colors.white }}>{busy ? "..." : "Publier"}</Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32, alignSelf: "stretch" }}
        >
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {KINDS.map((k) => (
              <Pressable
                key={k.value}
                onPress={() => setKind(k.value)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: kind === k.value ? colors.indigo50 : colors.cotton,
                  borderWidth: 1,
                  borderColor: kind === k.value ? colors.indigo700 : colors.line,
                }}
              >
                <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo900, fontSize: 13 }}>{k.label}</Text>
              </Pressable>
            ))}
          </View>

          <RichTextEditor value={text} onChange={setText} placeholder="Quoi de neuf dans la famille ?" minHeight={140} autoFocus />

          {media.length > 0 && (
            <View style={{ gap: 10 }}>
              {media.map((asset, i) => (
                <View key={`${asset.uri}-${i}`} style={{ borderRadius: 10, overflow: "hidden", backgroundColor: colors.indigo50 }}>
                  {isVideoAsset(asset) ? (
                    <VideoPlayer uri={asset.uri} height={180} />
                  ) : (
                    <Image source={{ uri: asset.uri }} style={{ width: "100%", aspectRatio: 4 / 3 }} />
                  )}
                  <View style={{ flexDirection: "row", justifyContent: "space-between", padding: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderTopWidth: 0 }}>
                    <Pressable onPress={() => replaceMedia(i)}>
                      <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>Remplacer</Text>
                    </Pressable>
                    <Pressable onPress={() => setMedia((prev) => prev.filter((_, j) => j !== i))}>
                      <Text style={{ fontFamily: fonts.uiSemi, color: colors.danger }}>Retirer</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}

          {kind === "poll" && (
            <View style={{ gap: 8 }}>
              <Text style={s.section}>Options du sondage</Text>
              {options.map((o, i) => (
                <TextInput
                  key={i}
                  value={o}
                  placeholder={`Choix ${i + 1}`}
                  placeholderTextColor={colors.muted}
                  onChangeText={(v) => setOptions((prev) => prev.map((x, j) => (j === i ? v : x)))}
                  style={s.field}
                />
              ))}
              {options.length < 6 && (
                <Pressable onPress={() => setOptions((prev) => [...prev, ""])}>
                  <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>+ Ajouter un choix</Text>
                </Pressable>
              )}
            </View>
          )}

          <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, gap: 10 }}>
            <Pressable onPress={addMedia} disabled={media.length >= 10} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, opacity: media.length >= 10 ? 0.4 : 1 }}>
              <View style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: colors.indigo50, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 18 }}>🖼️</Text>
              </View>
              <Text style={{ fontFamily: fonts.uiMedium, fontSize: 15, color: colors.indigo900 }}>
                Photo / vidéo / plusieurs médias
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

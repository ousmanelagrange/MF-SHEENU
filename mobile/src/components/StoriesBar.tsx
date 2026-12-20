import { useEffect, useState } from "react";
import { Alert, FlatList, Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, uploadImage, uploadMedia } from "../api";
import { isVideoAsset, pickMedia, type PickedMedia } from "../pickMedia";
import { ago, type StoryGroup } from "../social";
import { colors, fonts } from "../theme";
import { AuthorAvatar } from "./PostCard";
import { RichText } from "./RichText";
import { RichTextEditor } from "./RichTextEditor";
import { VideoPlayer } from "./VideoPlayer";

function isVideoUrl(url: string) {
  return /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(url);
}

export function StoriesBar() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [creating, setCreating] = useState(false);
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<{ group: number; story: number } | null>(null);

  const load = async () => {
    try {
      setGroups(await api<StoryGroup[]>("/stories"));
    } catch {
      setGroups([]);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const choose = async () => {
    const picked = await pickMedia(false, 1);
    if (picked[0]) setMedia(picked[0]);
  };

  const publish = async () => {
    if (!media) return;
    setBusy(true);
    try {
      const media_url = isVideoAsset(media)
        ? (await uploadMedia(media)).url
        : await uploadImage(media);
      await api("/stories", {
        method: "POST",
        body: { media_url, caption: caption.trim() || null },
      });
      setMedia(null);
      setCaption("");
      setCreating(false);
      await load();
    } catch (e) {
      Alert.alert("Story impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    if (!viewing) return;
    const group = groups[viewing.group];
    if (viewing.story + 1 < group.stories.length) {
      setViewing({ ...viewing, story: viewing.story + 1 });
    } else if (viewing.group + 1 < groups.length) {
      setViewing({ group: viewing.group + 1, story: 0 });
    } else {
      setViewing(null);
    }
  };

  const current = viewing ? groups[viewing.group]?.stories[viewing.story] : null;
  const currentAuthor = viewing ? groups[viewing.group]?.author : null;

  return (
    <>
      <View style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ height: 92 }}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 14, alignItems: "center" }}
          ListHeaderComponent={
            <Pressable onPress={() => setCreating(true)} style={{ width: 66, alignItems: "center", gap: 5 }}>
              <View style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: colors.indigo700, padding: 3 }}>
                <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: colors.indigo100, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 24, color: colors.indigo700 }}>+</Text>
                </View>
              </View>
              <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: colors.muted }}>Ma story</Text>
            </Pressable>
          }
          data={groups}
          keyExtractor={(g) => g.author.user_id}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => setViewing({ group: index, story: 0 })} style={{ width: 66, alignItems: "center", gap: 5 }}>
              <View style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: colors.brass, padding: 3 }}>
                <AuthorAvatar author={item.author} size={50} />
              </View>
              <Text numberOfLines={1} style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: colors.indigo900, maxWidth: 66 }}>
                {item.author.person?.last_name || item.author.name.split(" ").slice(-1)[0]}
              </Text>
            </Pressable>
          )}
        />
      </View>

      <Modal visible={creating} animationType="slide" onRequestClose={() => setCreating(false)}>
        <View style={{ flex: 1, backgroundColor: colors.cotton, paddingTop: insets.top }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.white }}>
            <Pressable onPress={() => setCreating(false)}><Text style={{ fontFamily: fonts.ui, color: colors.indigo700 }}>Annuler</Text></Pressable>
            <Text style={{ fontFamily: fonts.name, fontSize: 18, color: colors.indigo900 }}>Nouvelle story</Text>
            <Pressable onPress={publish} disabled={!media || busy} style={{ opacity: media && !busy ? 1 : 0.4 }}>
              <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>{busy ? "..." : "Publier"}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            <Pressable onPress={choose} style={{ height: 260, borderRadius: 12, overflow: "hidden", backgroundColor: colors.indigo50, alignItems: "center", justifyContent: "center" }}>
              {media ? (
                isVideoAsset(media) ? (
                  <VideoPlayer uri={media.uri} height={260} />
                ) : (
                  <Image source={{ uri: media.uri }} style={{ width: "100%", height: 260 }} />
                )
              ) : (
                <Text style={{ fontFamily: fonts.uiMedium, color: colors.muted }}>Choisir une photo ou une vidéo</Text>
              )}
            </Pressable>
            <RichTextEditor value={caption} onChange={setCaption} placeholder="Légende (facultative)" minHeight={90} />
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={!!current} animationType="fade" onRequestClose={() => setViewing(null)}>
        {current && currentAuthor && (
          <View style={{ flex: 1, backgroundColor: "#0B0D16", paddingTop: insets.top, paddingBottom: insets.bottom }}>
            <Pressable onPress={() => setViewing(null)} style={{ position: "absolute", top: insets.top + 12, right: 16, zIndex: 2 }}>
              <Text style={{ color: colors.white, fontSize: 22 }}>✕</Text>
            </Pressable>
            <Pressable onPress={next} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              {isVideoUrl(current.media_url) ? (
                <VideoPlayer uri={current.media_url} height={height * 0.6} />
              ) : (
                <Image source={{ uri: current.media_url }} style={{ width: "100%", height: height * 0.6 }} resizeMode="contain" />
              )}
            </Pressable>
            <View style={{ padding: 20, gap: 6 }}>
              <Text style={{ fontFamily: fonts.name, fontSize: 17, color: colors.white }}>{currentAuthor.name}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: "#D7DAE6" }}>{ago(current.created_at)}</Text>
              {!!current.caption && <RichText text={current.caption} style={{ fontFamily: fonts.ui, fontSize: 15, color: colors.white }} />}
            </View>
          </View>
        )}
      </Modal>
    </>
  );
}

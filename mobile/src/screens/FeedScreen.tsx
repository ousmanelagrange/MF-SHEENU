import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { FlatList, Image, Modal, Pressable, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, uploadImage, uploadMedia } from "../api";
import { PostCard } from "../components/PostCard";
import { RichTextEditor } from "../components/RichTextEditor";
import { StoriesBar } from "../components/StoriesBar";
import { Empty, Loader, MeAvatar, s } from "../components/ui";
import { VideoPlayer } from "../components/VideoPlayer";
import { isVideoAsset, pickMedia, type PickedMedia } from "../pickMedia";
import type { Post } from "../social";
import type { PersonDetail } from "../types";
import { isQueued, send } from "../sync";
import { colors, fonts } from "../theme";

const plain = (value: string) => value.replace(/[*_\n]/g, " ").trim();

export function FeedScreen({
  mePersonId,
  onOpenPost,
  onCompose,
}: {
  mePersonId: string | null;
  onOpenPost: (id: string) => void;
  onCompose: (kind?: Post["kind"]) => void;
}) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Post[]>([]);
  const [me, setMe] = useState<PersonDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);
  const [editText, setEditText] = useState("");
  const [editMedia, setEditMedia] = useState<PickedMedia[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: Post[] }>("/feed");
      setItems(r.items);
    } finally {
      setLoading(false);
    }
  }, []);
  const loadMe = useCallback(async () => {
    if (!mePersonId) {
      setMe(null);
      return;
    }
    try {
      setMe(await api<PersonDetail>(`/persons/${mePersonId}`));
    } catch {
      setMe(null);
    }
  }, [mePersonId]);
  useFocusEffect(useCallback(() => { void load(); void loadMe(); }, [load, loadMe]));
  const refresh = async () => { setRefreshing(true); await load().finally(() => setRefreshing(false)); };

  const editPost = (post: Post) => {
    setEditing(post);
    setEditText(post.text);
    setEditMedia(post.media.map((uri) => ({ uri, existing: true })));
  };

  const addEditMedia = async () => {
    const picked = await pickMedia(true, 10 - editMedia.length);
    if (picked.length) setEditMedia((prev) => [...prev, ...picked].slice(0, 10));
  };

  const saveEdit = async () => {
    if (!editing || saving) return;
    setSaving(true);
    try {
      const media: string[] = [];
      for (const asset of editMedia) {
        media.push(asset.existing ? asset.uri : isVideoAsset(asset) ? (await uploadMedia(asset)).url : await uploadImage(asset));
      }
      const body = { text: plain(editText), media };
      const r = await send<Post>(`/posts/${editing.id}`, {
        method: "PATCH",
        body,
        label: "Modification d'une publication",
      });
      setItems((prev) =>
        prev.map((p) => (p.id === editing.id ? (isQueued(r) ? { ...p, ...body, pending: true } : r) : p)),
      );
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const removePost = async (post: Post) => {
    const r = await send(`/posts/${post.id}`, { method: "DELETE", label: "Suppression d'une publication" });
    if (!isQueued(r)) setItems((prev) => prev.filter((p) => p.id !== post.id));
  };

  const moderate = async (post: Post, field: "pinned" | "hidden", value: boolean) => {
    const r = await send<Post>(`/posts/${post.id}`, {
      method: "PATCH",
      body: { [field]: value },
      label: "Modération d'une publication",
    });
    if (!isQueued(r)) setItems((prev) => prev.map((p) => (p.id === post.id ? r : p)));
  };

  const header = (
    <View style={{ backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 8, borderBottomColor: colors.cotton }}>
        <Pressable onPress={() => onCompose("post")} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <MeAvatar person={me} size={40} showPlus />
          <View style={{ flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.cotton }}>
            <Text style={{ fontFamily: fonts.ui, color: colors.muted, fontSize: 15 }}>Quoi de neuf dans la famille ?</Text>
          </View>
        </Pressable>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          <Pressable onPress={() => onCompose("post")} style={{ flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingVertical: 8 }}>
            <Text>🖼️</Text><Text style={{ fontFamily: fonts.uiMedium, color: colors.muted }}>Photo / Vidéo</Text>
          </Pressable>
          <Pressable onPress={() => onCompose("poll")} style={{ flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingVertical: 8 }}>
            <Text>📊</Text><Text style={{ fontFamily: fonts.uiMedium, color: colors.muted }}>Sondage</Text>
          </Pressable>
        </View>
    </View>
  );

  return (
    <View style={s.screen}>
      <StoriesBar mePerson={me} />
      {loading ? (
        <Loader />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(p) => p.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.indigo700} />}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: 40 + Math.max(insets.bottom, 10) }}
          ListEmptyComponent={<Empty icon="✦" text="Aucune publication. Partagez une nouvelle avec la famille." />}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onChange={(p) => setItems((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
              onOpen={() => onOpenPost(item.id)}
              onEdit={() => editPost(item)}
              onDelete={() => removePost(item)}
              onPin={(value) => moderate(item, "pinned", value)}
              onHide={(value) => moderate(item, "hidden", value)}
            />
          )}
        />
      )}
      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: colors.white, borderRadius: 10, padding: 16, gap: 12, maxHeight: "85%" }}>
            <Text style={{ fontFamily: fonts.name, fontSize: 20, color: colors.indigo700 }}>Modifier la publication</Text>
            <RichTextEditor value={editText} onChange={setEditText} placeholder="Texte de la publication" minHeight={90} />
            {editMedia.length > 0 && (
              <View style={{ gap: 8 }}>
                {editMedia.map((asset, i) => (
                  <View key={`${asset.uri}-${i}`} style={{ borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: colors.line }}>
                    {isVideoAsset(asset) || /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(asset.uri) ? (
                      <VideoPlayer uri={asset.uri} height={150} />
                    ) : (
                      <Image source={{ uri: asset.uri }} style={{ width: "100%", height: 150 }} />
                    )}
                    <Pressable onPress={() => setEditMedia((prev) => prev.filter((_, j) => j !== i))} style={{ padding: 8, backgroundColor: colors.white }}>
                      <Text style={{ fontFamily: fonts.uiSemi, color: colors.danger }}>Retirer</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            <Pressable onPress={addEditMedia} disabled={editMedia.length >= 10} style={{ opacity: editMedia.length >= 10 ? 0.4 : 1 }}>
              <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>+ Ajouter / remplacer des médias</Text>
            </Pressable>
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 14 }}>
              <Pressable onPress={() => setEditing(null)}><Text style={{ fontFamily: fonts.uiSemi, color: colors.muted }}>Annuler</Text></Pressable>
              <Pressable onPress={saveEdit} disabled={saving || (!plain(editText) && editMedia.length === 0)} style={{ opacity: saving || (!plain(editText) && editMedia.length === 0) ? 0.4 : 1 }}>
                <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>{saving ? "..." : "Enregistrer"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Le fil de la famille : composer (photo, annonce, sondage) puis la liste des publications.

import { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, Image, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, uploadImage } from "../api";
import { PostCard } from "../components/PostCard";
import { Empty, Loader, Segmented, s } from "../components/ui";
import { pickImages } from "../pickImages";
import { isQueued, send } from "../sync";
import type { Post } from "../social";
import { colors, fonts } from "../theme";

const KINDS = [
  { value: "post", label: "Message" },
  { value: "announcement", label: "Annonce" },
  { value: "poll", label: "Sondage" },
];

const EMPTY: Post = {
  id: "", kind: "post", life_event: null, text: "", media: [], persons: [],
  author: { user_id: "", name: "", person: null }, on_behalf_of: null, pinned: false, hidden: false,
  created_at: "", edited_at: null, reactions: {}, my_reaction: null, comments_count: 0,
  poll: null, my_vote: null, can_edit: false, can_moderate: false,
};

export function FeedScreen({ onOpenPost }: { onOpenPost: (id: string) => void }) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [kind, setKind] = useState("post");
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);
  const [editText, setEditText] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: Post[] }>("/posts");
      setItems(r.items);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const refresh = async () => { setRefreshing(true); await load().finally(() => setRefreshing(false)); };

  const addPhotos = async () => {
    const picked = await pickImages(true);
    if (picked.length) setPhotos((p) => [...p, ...picked.map((x) => x.uri)].slice(0, 10));
  };
  const replacePhoto = async (index: number) => {
    const picked = await pickImages(false);
    if (picked[0]) setPhotos((p) => p.map((u, i) => (i === index ? picked[0].uri : u)));
  };

  const publish = async () => {
    if (!text.trim() && photos.length === 0 && kind !== "poll") return;
    const pollOptions = kind === "poll" ? options.map((o) => o.trim()).filter(Boolean) : [];
    if (kind === "poll" && pollOptions.length < 2) return;
    setBusy(true);
    try {
      const media: string[] = [];
      for (const uri of photos) media.push(await uploadImage({ uri }));
      const body = { kind, text: text.trim(), media, person_ids: [], poll_options: pollOptions };
      const r = await send<Post>("/posts", { method: "POST", body, label: "Publication sur le fil" });
      if (isQueued(r)) {
        const opId = `local-${Date.now()}`;
        const local: Post = {
          ...EMPTY,
          id: opId,
          kind: kind as Post["kind"],
          text: body.text,
          media,
          poll: pollOptions.length ? pollOptions.map((label, i) => ({ id: `${opId}-${i}`, label, votes: 0 })) : null,
          created_at: new Date().toISOString(),
          pending: true,
        };
        setItems((prev) => [local, ...prev]);
      } else {
        setItems((prev) => [r, ...prev]);
      }
      setText(""); setPhotos([]); setOptions(["", ""]); setKind("post");
    } finally {
      setBusy(false);
    }
  };

  const editPost = (post: Post) => {
    setEditing(post);
    setEditText(post.text);
  };
  const saveEdit = async () => {
    if (!editing) return;
    const next = editText.trim();
    if (!next) return;
    const r = await send<Post>(`/posts/${editing.id}`, { method: "PATCH", body: { text: next }, label: "Modification d'une publication" });
    if (!isQueued(r)) setItems((prev) => prev.map((p) => (p.id === editing.id ? r : p)));
    else setItems((prev) => prev.map((p) => (p.id === editing.id ? { ...p, text: next, pending: true } : p)));
    setEditing(null);
  };

  const removePost = (post: Post) => {
    Alert.alert("Supprimer la publication", "Cette publication sera retirée du fil.", [
      { text: "Annuler", style: "cancel" },
      { text: "Supprimer", style: "destructive", onPress: async () => {
        const r = await send(`/posts/${post.id}`, { method: "DELETE", label: "Suppression d'une publication" });
        if (!isQueued(r)) setItems((prev) => prev.filter((p) => p.id !== post.id));
      } },
    ]);
  };

  const header = (
    <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8, gap: 10 }}>
      <Text style={s.eyebrow}>Nouvelle publication</Text>
      <Segmented value={kind} onChange={setKind} options={KINDS.map((k) => [k.value, k.label] as [string, string])} />
      <TextInput placeholder="Écrivez quelque chose à la famille…" placeholderTextColor={colors.muted} value={text} onChangeText={setText} multiline style={[s.field, { minHeight: 72, textAlignVertical: "top" }]} />
      {photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {photos.map((uri, i) => (
            <View key={`${uri}-${i}`} style={{ width: 110 }}>
              <Image source={{ uri }} style={{ width: 110, height: 110, borderRadius: 6, backgroundColor: colors.indigo50 }} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
                <Pressable onPress={() => replacePhoto(i)}><Text style={{ fontFamily: fonts.uiSemi, fontSize: 12, color: colors.indigo700 }}>Remplacer</Text></Pressable>
                <Pressable onPress={() => setPhotos((p) => p.filter((_, j) => j !== i))}><Text style={{ fontFamily: fonts.uiSemi, fontSize: 12, color: colors.danger }}>Retirer</Text></Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      {kind === "poll" && (
        <View style={{ gap: 6 }}>
          {options.map((o, i) => (
            <TextInput key={i} placeholder={`Choix ${i + 1}`} placeholderTextColor={colors.muted} value={o} onChangeText={(v) => setOptions((prev) => prev.map((x, j) => (j === i ? v : x)))} style={s.field} />
          ))}
          {options.length < 6 && <Pressable onPress={() => setOptions((p) => [...p, ""])}><Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>+ Ajouter un choix</Text></Pressable>}
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center", marginTop: 4 }}>
        <Pressable onPress={addPhotos} style={s.secondaryBtn}><Text style={s.secondaryBtnText}>{photos.length ? "Ajouter des photos" : "Photo"}</Text></Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={publish} disabled={busy} style={[s.primaryBtn, { paddingHorizontal: 18, paddingVertical: 10 }, busy && { opacity: 0.6 }]}>
          <Text style={[s.primaryBtnText, { fontSize: 15 }]}>{busy ? "…" : "Publier"}</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={s.screen}>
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
            />
          )}
        />
      )}
      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: colors.white, borderRadius: 10, padding: 16, gap: 12 }}>
            <Text style={{ fontFamily: fonts.name, fontSize: 20, color: colors.indigo700 }}>Modifier la publication</Text>
            <TextInput
              value={editText}
              onChangeText={setEditText}
              multiline
              style={[s.field, { minHeight: 100, textAlignVertical: "top" }]}
              placeholder="Texte de la publication"
              placeholderTextColor={colors.muted}
            />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 14 }}>
              <Pressable onPress={() => setEditing(null)}><Text style={{ fontFamily: fonts.uiSemi, color: colors.muted }}>Annuler</Text></Pressable>
              <Pressable onPress={saveEdit} disabled={!editText.trim()} style={{ opacity: editText.trim() ? 1 : 0.4 }}><Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>Enregistrer</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

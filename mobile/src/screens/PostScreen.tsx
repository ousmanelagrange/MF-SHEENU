import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, type ScrollViewInstance, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, readCache } from "../api";
import { AuthorAvatar, PostCard } from "../components/PostCard";
import { RichText } from "../components/RichText";
import { RichTextEditor } from "../components/RichTextEditor";
import { s } from "../components/ui";
import { ago, ME, type CommentItem, type Post } from "../social";
import { isQueued, send } from "../sync";
import { colors, fonts } from "../theme";

const plain = (value: string) => value.replace(/[*_\n]/g, " ").trim();

export function PostScreen({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const inputRef = useRef<TextInputInstance | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    void api<Post>(`/posts/${id}`)
      .then(setPost)
      .catch(async () => setPost((await readCache<{ items: Post[] }>("/feed"))?.items.find((p) => p.id === id) ?? null));
    void api<CommentItem[]>(`/posts/${id}/comments`)
      .then(setComments)
      .catch(() => setComments([]));
  }, [id]);

  const sendComment = async (parentId: string | null = null) => {
    const value = parentId ? replyText : text;
    if (!plain(value)) return;
    try {
      const r = await send<CommentItem>(`/posts/${id}/comments`, {
        method: "POST",
        body: { text: plain(value), parent_id: parentId },
        label: `Commentaire : ${plain(value).slice(0, 60)}`,
      });
      const c = isQueued(r)
        ? {
            id: `local-${Date.now()}`,
            parent_id: parentId,
            author: ME,
            text: plain(value),
            created_at: new Date().toISOString(),
            can_delete: false,
            pending: true,
          }
        : r;
      setComments((prev) => [...prev, c]);
      setPost((prev) => (prev ? { ...prev, comments_count: prev.comments_count + 1 } : prev));
      if (parentId) {
        setReplyText("");
        setReplyTo(null);
      } else {
        setText("");
      }
    } catch (e) {
      Alert.alert("Commentaire impossible", (e as Error).message);
    }
  };

  const remove = async (comment: CommentItem) => {
    await api(`/comments/${comment.id}`, { method: "DELETE" });
    const doomed = new Set<string>([comment.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of comments) {
        if (c.parent_id && doomed.has(c.parent_id) && !doomed.has(c.id)) {
          doomed.add(c.id);
          changed = true;
        }
      }
    }
    setComments((prev) => prev.filter((c) => !doomed.has(c.id)));
    setPost((prev) => (prev ? { ...prev, comments_count: Math.max(0, prev.comments_count - doomed.size) } : prev));
  };

  if (!post) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const build = (parentId: string | null): CommentItem[] =>
    comments
      .filter((c) => (c.parent_id ?? null) === parentId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((c) => ({ ...c, replies: build(c.id) }));

  const renderComment = (c: CommentItem, depth: number): ReactNode => (
    <View key={c.id} style={{ marginLeft: depth * 18, paddingLeft: depth ? 10 : 0, borderLeftWidth: depth ? 1 : 0, borderLeftColor: colors.line, paddingVertical: 10, gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20 }}>
        <AuthorAvatar author={c.author} size={30} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.name, fontSize: 14, color: colors.indigo900 }}>
            {c.author.name}{" "}
            <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.pending ? colors.brass : colors.muted }}>
              {c.pending ? "en attente d'envoi" : ago(c.created_at)}
            </Text>
          </Text>
          <RichText
            text={c.text}
            style={{ fontFamily: fonts.ui, fontSize: 15, lineHeight: 21, color: colors.indigo900, marginTop: 2 }}
          />
          <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
            <Pressable onPress={() => setReplyTo(replyTo === c.id ? null : c.id)}>
              <Text style={{ fontFamily: fonts.uiSemi, fontSize: 13, color: colors.indigo700 }}>Répondre</Text>
            </Pressable>
            {c.can_delete && (
              <Pressable onPress={() => remove(c)}>
                <Text style={{ fontFamily: fonts.uiSemi, fontSize: 13, color: colors.danger }}>Supprimer</Text>
              </Pressable>
            )}
          </View>
          {replyTo === c.id && (
            <View style={{ marginTop: 8, gap: 8 }}>
              <RichTextEditor
                value={replyText}
                onChange={setReplyText}
                placeholder={`Répondre à ${c.author.name}`}
                minHeight={60}
              />
              <Pressable onPress={() => sendComment(c.id)} disabled={!plain(replyText)} style={{ alignSelf: "flex-start", opacity: plain(replyText) ? 1 : 0.4 }}>
                <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>Envoyer</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
      {(c.replies ?? []).map((child) => renderComment(child, depth + 1))}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.cotton }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={90}
    >
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
      >
        <PostCard
          post={post}
          onChange={setPost}
          detail
          onComment={() => {
            inputRef.current?.focus();
            scrollRef.current?.scrollToEnd({ animated: true });
          }}
        />
        <Text style={s.section}>{comments.length ? "Commentaires" : "Aucun commentaire pour l'instant"}</Text>
        {build(null).map((c) => renderComment(c, 0))}
      </ScrollView>
      <View
        style={{ flexDirection: "row", gap: 8, alignItems: "flex-end", paddingHorizontal: 12, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 10), borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white }}
      >
        <View style={{ flex: 1 }}>
          <RichTextEditor
            value={text}
            onChange={setText}
            placeholder="Votre commentaire"
            minHeight={48}
            inputRef={inputRef}
          />
        </View>
        <Pressable
          onPress={() => sendComment()}
          disabled={!plain(text)}
          style={{ justifyContent: "center", paddingVertical: 10, opacity: plain(text) ? 1 : 0.4 }}
        >
          <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>Envoyer</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

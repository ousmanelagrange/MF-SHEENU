import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { isQueued, send } from "../sync";
import { ago, kindLabel, REACTIONS, toggleReaction, type Author, type Post } from "../social";
import { colors, fonts } from "../theme";
import { Avatar } from "./ui";
import { RichText } from "./RichText";
import { VideoPlayer } from "./VideoPlayer";

export function AuthorAvatar({ author, size = 40 }: { author: Author; size?: number }) {
  if (author.person) return <Avatar person={author.person} size={size} />;
  const initials = author.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.indigo100,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontFamily: fonts.name, fontSize: size * 0.38, color: colors.indigo700 }}>{initials}</Text>
    </View>
  );
}

function isVideo(url: string) {
  return /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(url);
}

function Thumb({ uri, height = 140, onPress }: { uri: string; height?: number; onPress?: () => void }) {
  const body = isVideo(uri) ? (
    <VideoPlayer uri={uri} height={height} />
  ) : (
    <Image source={{ uri }} style={{ width: "100%", height, backgroundColor: colors.indigo50 }} resizeMode="cover" />
  );
  return onPress ? <Pressable onPress={onPress}>{body}</Pressable> : body;
}

export function PostCard({
  post,
  onChange,
  onOpen,
  onEdit,
  onDelete,
  onPin,
  onHide,
  onComment,
  detail = false,
}: {
  post: Post;
  onChange: (p: Post) => void;
  onOpen?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onPin?: (pinned: boolean) => void;
  onHide?: (hidden: boolean) => void;
  onComment?: () => void;
  detail?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const label = kindLabel(post);
  const announcement = post.kind === "announcement";
  const totalVotes = post.poll?.reduce((n, o) => n + o.votes, 0) ?? 0;

  const actions = [
    ...(onEdit && post.can_edit ? [{ key: "edit", label: "Modifier" }] : []),
    ...(onDelete && (post.can_moderate || post.can_edit) ? [{ key: "delete", label: "Supprimer" }] : []),
    ...(onPin && post.can_moderate ? [{ key: "pin", label: post.pinned ? "Désépingler" : "Épingler" }] : []),
    ...(onHide && post.can_moderate ? [{ key: "hide", label: post.hidden ? "Rendre visible" : "Masquer" }] : []),
  ];

  const runAction = (key: string) => {
    setMenuOpen(false);
    setConfirm(null);
    if (key === "edit") onEdit?.();
    if (key === "delete") onDelete?.();
    if (key === "pin") onPin?.(!post.pinned);
    if (key === "hide") onHide?.(!post.hidden);
  };

  const react = async (key: string) => {
    const removing = post.my_reaction === key;
    if (post.pending) return;
    onChange(toggleReaction(post, key));
    await send(`/posts/${post.id}/reaction`, {
      method: removing ? "DELETE" : "PUT",
      body: removing ? undefined : { emoji: key },
      label: removing ? "Retrait d'une réaction" : "Réaction à une publication",
    }).catch(() => undefined);
  };

  const vote = async (optionId: string) => {
    if (post.pending || !post.poll) return;
    const r = await send<Post>(`/posts/${post.id}/vote`, { method: "POST", body: { option_id: optionId }, label: "Vote à un sondage" });
    if (!isQueued(r)) return onChange(r);
    const poll = post.poll.map((o) => ({
      ...o,
      votes: o.votes + (o.id === optionId ? 1 : 0) - (o.id === post.my_vote ? 1 : 0),
    }));
    onChange({ ...post, poll, my_vote: optionId });
  };

  const media = () => {
    if (post.media.length === 0) return null;
    if (detail) {
      return (
        <View style={{ marginTop: 10, gap: 10 }}>
          {post.media.map((uri, i) => (
            <View key={`${uri}-${i}`} style={{ borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: colors.line }}>
              <Thumb uri={uri} height={220} />
              <View style={{ flexDirection: "row", gap: 12, padding: 10, backgroundColor: colors.white }}>
                <Pressable onPress={() => react("love")}>
                  <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: colors.indigo700 }}>❤️ Réagir</Text>
                </Pressable>
                <Pressable onPress={onComment}>
                  <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: colors.indigo700 }}>💬 Commenter</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      );
    }
    if (post.media.length === 1) {
      return (
        <View style={{ marginTop: 10, borderRadius: 8, overflow: "hidden" }}>
          <Thumb uri={post.media[0]} height={220} onPress={onOpen} />
        </View>
      );
    }
    return (
      <Pressable onPress={onOpen} style={{ marginTop: 10, flexDirection: "row", borderRadius: 8, overflow: "hidden", height: 140, gap: 2 }}>
        <View style={{ width: "50%" }}>
          <Thumb uri={post.media[0]} />
        </View>
        <View style={{ width: "25%" }}>
          <Thumb uri={post.media[1]} />
        </View>
        <View style={{ width: "25%", backgroundColor: colors.indigo900, alignItems: "center", justifyContent: "center" }}>
          {post.media[2] ? <Thumb uri={post.media[2]} height={140} /> : null}
          <View style={{ position: "absolute", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", backgroundColor: "rgba(11,13,22,0.55)" }}>
            <Text style={{ color: colors.white, fontFamily: fonts.uiSemi, fontSize: 20 }}>+{post.media.length - 2}</Text>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        backgroundColor: announcement ? colors.brassSoft : colors.white,
        borderLeftWidth: announcement ? 3 : 0,
        borderLeftColor: colors.brass,
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <AuthorAvatar author={post.author} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.name, fontSize: 15, color: colors.indigo700 }}>{post.author.name}</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: post.pending ? colors.brass : colors.muted }}>
            {post.pending
              ? "En attente d'envoi"
              : `${label ? `${label}, ` : ""}${ago(post.created_at)}${post.edited_at ? " · modifié" : ""}`}
          </Text>
        </View>
        {!post.pending && actions.length > 0 && (
          <View style={{ position: "relative" }}>
            <Pressable
              onPress={() => setMenuOpen((v) => !v)}
              hitSlop={10}
              style={{ paddingHorizontal: 6, paddingVertical: 4 }}
            >
              <Text style={{ fontSize: 20, color: colors.muted, lineHeight: 20 }}>⋯</Text>
            </Pressable>
            {menuOpen && (
              <View
                style={{
                  position: "absolute",
                  right: 0,
                  top: 30,
                  zIndex: 20,
                  width: 210,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: colors.line,
                  backgroundColor: colors.white,
                  paddingVertical: 4,
                  shadowColor: "#000",
                  shadowOpacity: 0.16,
                  shadowRadius: 8,
                  elevation: 8,
                }}
              >
                {actions.map((action) => (
                  <Pressable
                    key={action.key}
                    onPress={() => setConfirm(action.key)}
                    style={{ paddingHorizontal: 12, paddingVertical: 9 }}
                  >
                    <Text
                      style={{
                        fontFamily: fonts.uiMedium,
                        fontSize: 14,
                        color: action.key === "delete" ? colors.danger : colors.indigo900,
                      }}
                    >
                      {action.label}
                    </Text>
                  </Pressable>
                ))}
                {confirm && (
                  <View style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 10, gap: 8 }}>
                    <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: colors.muted }}>
                      Confirmer « {actions.find((a) => a.key === confirm)?.label} » ?
                    </Text>
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <Pressable onPress={() => setConfirm(null)}>
                        <Text style={{ fontFamily: fonts.uiSemi, color: colors.muted }}>Non</Text>
                      </Pressable>
                      <Pressable onPress={() => runAction(confirm)}>
                        <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>Oui</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      </View>

      {!!post.text && (
        <RichText
          text={post.text}
          style={{ fontFamily: fonts.ui, fontSize: 15.5, lineHeight: 22, color: colors.indigo900, marginTop: 10 }}
        />
      )}
      {media()}

      {post.poll && (
        <View style={{ marginTop: 10, gap: 6 }}>
          {post.poll.map((o) => {
            const share = totalVotes ? o.votes / totalVotes : 0;
            const mine = post.my_vote === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => vote(o.id)}
                style={{ borderWidth: 1, borderColor: mine ? colors.indigo700 : colors.line, borderRadius: 6, overflow: "hidden", backgroundColor: colors.white }}
              >
                <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${share * 100}%`, backgroundColor: colors.indigo50 }} />
                <View style={{ flexDirection: "row", justifyContent: "space-between", padding: 10 }}>
                  <Text style={{ fontFamily: mine ? fonts.uiSemi : fonts.ui, color: colors.indigo900 }}>{o.label}</Text>
                  <Text style={{ fontFamily: fonts.ui, color: colors.muted }}>{o.votes}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 }}>
        {REACTIONS.map((r) => {
          const n = post.reactions[r.key] ?? 0;
          const mine = post.my_reaction === r.key;
          return (
            <Pressable
              key={r.key}
              onPress={() => react(r.key)}
              accessibilityLabel={`Réagir ${r.key}`}
              style={{ flexDirection: "row", gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14, borderWidth: 1, borderColor: mine ? colors.indigo700 : colors.line, backgroundColor: mine ? colors.indigo50 : colors.white }}
            >
              <Text>{r.emoji}</Text>
              {n > 0 && <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.5, color: colors.indigo900 }}>{n}</Text>}
            </Pressable>
          );
        })}
        <View style={{ flex: 1 }} />
        {onOpen && !post.pending && !detail && (
          <Pressable onPress={onOpen} hitSlop={8}>
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: 14, color: colors.indigo700 }}>
              {post.comments_count ? `${post.comments_count} commentaire${post.comments_count > 1 ? "s" : ""}` : "Commenter"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

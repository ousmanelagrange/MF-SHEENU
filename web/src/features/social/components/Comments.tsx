import { Button, Spin } from "antd";
import { useEffect, useState } from "react";
import { Avatar } from "../../../components/Person";
import { api } from "../../../lib/api";
import type { CommentItem } from "../../../types";
import { ago } from "../format";
import { RichText, RichTextEditor, sanitizeRichText } from "./RichTextEditor";

const asText = (html: string) => sanitizeRichText(html).replace(/<[^>]*>/g, " ").trim();

export function Comments({ postId, onCount }: { postId: string; onCount: (n: number) => void }) {
  const [items, setItems] = useState<CommentItem[] | null>(null);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  useEffect(() => {
    void api<CommentItem[]>(`/posts/${postId}/comments`).then(setItems);
  }, [postId]);

  const update = (next: CommentItem[]) => {
    setItems(next);
    onCount(next.length);
  };

  const send = async (parentId: string | null = null) => {
    const value = parentId ? replyText : text;
    if (!asText(value)) return;
    const c = await api<CommentItem>(`/posts/${postId}/comments`, {
      method: "POST",
      body: { text: sanitizeRichText(value), parent_id: parentId },
    });
    if (parentId) {
      setReplyText("");
      setReplyTo(null);
    } else {
      setText("");
    }
    update([...(items ?? []), c]);
  };

  const remove = async (id: string) => {
    await api(`/comments/${id}`, { method: "DELETE" });
    const doomed = new Set<string>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of items ?? []) {
        if (c.parent_id && doomed.has(c.parent_id) && !doomed.has(c.id)) {
          doomed.add(c.id);
          changed = true;
        }
      }
    }
    update((items ?? []).filter((c) => !doomed.has(c.id)));
  };

  if (!items) return <Spin size="small" style={{ margin: 12 }} />;

  const childrenOf = (parentId: string | null) =>
    items
      .filter((c) => c.parent_id === parentId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const renderComment = (c: CommentItem, depth: number): React.ReactNode => (
    <div key={c.id} className={`comment${depth ? " comment--reply" : ""}`} style={{ marginLeft: depth * 20 }}>
      {c.author.person && <Avatar person={c.author.person} size={28} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="pname" style={{ fontSize: 14 }}>
          {c.author.name}
        </span>{" "}
        <span className="years">{ago(c.created_at)}</span>
        <RichText html={c.text} />
        <div className="comment__actions">
          <Button type="link" size="small" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>
            Répondre
          </Button>
          {c.can_delete && (
            <Button type="link" size="small" danger onClick={() => remove(c.id)}>
              Supprimer
            </Button>
          )}
        </div>
        {replyTo === c.id && (
          <div className="comment__reply">
            <RichTextEditor
              value={replyText}
              onChange={setReplyText}
              placeholder={`Répondre à ${c.author.name}`}
              minHeight={56}
            />
            <Button type="primary" size="small" disabled={!asText(replyText)} onClick={() => send(c.id)}>
              Envoyer
            </Button>
          </div>
        )}
      </div>
      {childrenOf(c.id).map((child) => renderComment(child, depth + 1))}
    </div>
  );

  return (
    <div className="comments">
      {childrenOf(null).map((c) => renderComment(c, 0))}
      <div className="comment__composer">
        <RichTextEditor value={text} onChange={setText} placeholder="Écrire un commentaire" minHeight={56} />
        <Button onClick={() => send()} disabled={!asText(text)}>
          Envoyer
        </Button>
      </div>
    </div>
  );
}

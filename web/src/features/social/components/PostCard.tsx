import { MoreOutlined, PictureOutlined, VideoCameraOutlined } from "@ant-design/icons";
import { App, Button, Dropdown, Input, Modal, Popconfirm, Upload } from "antd";
import { useState } from "react";
import { Link } from "react-router";
import { Avatar } from "../../../components/Person";
import { api } from "../../../lib/api";
import type { Post } from "../../../types";
import { LIFE_EVENTS, REACTIONS, ago, isVideo, uploadImage, uploadMedia } from "../format";
import { Comments } from "./Comments";
import { RichText, RichTextEditor, sanitizeRichText } from "./RichTextEditor";

export function PostCard({ post, onChange, onRemove }: { post: Post; onChange: (p: Post) => void; onRemove: () => void }) {
  const { message } = App.useApp();
  const [showComments, setShowComments] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.text);
  const [draftMedia, setDraftMedia] = useState<string[]>(post.media);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [gallery, setGallery] = useState(false);

  const label =
    post.kind === "announcement"
      ? "Annonce du bureau"
      : post.kind === "life_event"
        ? LIFE_EVENTS[post.life_event ?? "other"]
        : post.kind === "poll"
          ? "Sondage"
          : null;

  const react = async (key: string) => {
    const removing = post.my_reaction === key;
    await api(`/posts/${post.id}/reaction`, removing ? { method: "DELETE" } : { method: "PUT", body: { emoji: key } });
    const reactions = { ...post.reactions };
    if (post.my_reaction) reactions[post.my_reaction] = Math.max(0, (reactions[post.my_reaction] ?? 1) - 1);
    if (!removing) reactions[key] = (reactions[key] ?? 0) + 1;
    onChange({ ...post, reactions, my_reaction: removing ? null : key });
  };

  const vote = async (optionId: string) => {
    onChange(await api<Post>(`/posts/${post.id}/vote`, { method: "POST", body: { option_id: optionId } }));
  };

  const patch = async (body: object) => {
    onChange(await api<Post>(`/posts/${post.id}`, { method: "PATCH", body }));
  };

  const addMedia = async (file: File, video: boolean) => {
    try {
      const url = video ? await uploadMedia(file) : await uploadImage(file);
      setDraftMedia((m) => [...m, url]);
    } catch (e) {
      message.error((e as Error).message);
    }
    return false;
  };

  const saveEdit = async () => {
    await patch({ text: sanitizeRichText(draft), media: draftMedia });
    setEditing(false);
  };

  const report = async () => {
    await api("/reports", { method: "POST", body: { post_id: post.id, reason } });
    setReporting(false);
    setReason("");
    message.success("Signalement envoyé à la modération.");
  };

  const totalVotes = post.poll?.reduce((sum, o) => sum + o.votes, 0) ?? 0;
  const menu = [
    ...(post.can_edit ? [{ key: "edit", label: "Modifier" }] : []),
    ...(post.can_moderate ? [{ key: "pin", label: post.pinned ? "Désépingler" : "Épingler en haut du fil" }] : []),
    ...(post.can_moderate ? [{ key: "hide", label: post.hidden ? "Rendre visible" : "Masquer" }] : []),
    ...(!post.can_edit ? [{ key: "report", label: "Signaler" }] : []),
    ...((post.can_edit || post.can_moderate)
      ? [
          {
            key: "delete",
            label: (
              <Popconfirm
                title="Supprimer cette publication ?"
                okText="Supprimer"
                cancelText="Annuler"
                onConfirm={async () => {
                  await api(`/posts/${post.id}`, { method: "DELETE" });
                  onRemove();
                }}
              >
                <button type="button" className="post-menu__delete" onClick={(e) => e.stopPropagation()}>
                  Supprimer
                </button>
              </Popconfirm>
            ),
          },
        ]
      : []),
  ];

  const tile = (url: string, key: string) =>
    isVideo(url) ? (
      <video key={key} src={url} controls muted playsInline />
    ) : (
      <img key={key} src={url} alt="" />
    );

  return (
    <article className={`post${post.kind === "announcement" ? " post--announcement" : ""}${post.hidden ? " post--hidden" : ""}`}>
      <header className="post__head">
        {post.author.person ? <Avatar person={post.author.person} size={40} /> : <span className="avatar" style={{ width: 40, height: 40 }} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <span className="pname">
            {post.author.person ? <Link to={`/personnes/${post.author.person.id}`}>{post.author.name}</Link> : post.author.name}
          </span>
          {post.on_behalf_of && <span className="years"> pour {post.on_behalf_of.display_name}</span>}
          <span className="years" style={{ display: "block" }}>
            {label ? `${label}, ` : ""}
            {ago(post.created_at)}
            {post.edited_at ? ", modifié" : ""}
            {post.hidden ? ", masqué" : ""}
          </span>
        </div>
        {menu.length > 0 && (
          <Dropdown
            trigger={["click"]}
            menu={{
              items: menu,
              onClick: ({ key }) => {
                if (key === "edit") {
                  setDraft(post.text);
                  setDraftMedia(post.media);
                  setEditing(true);
                }
                if (key === "pin") void patch({ pinned: !post.pinned });
                if (key === "hide") void patch({ hidden: !post.hidden });
                if (key === "report") setReporting(true);
              },
            }}
          >
            <Button type="text" icon={<MoreOutlined />} aria-label="Actions" />
          </Dropdown>
        )}
      </header>

      {editing ? (
        <div style={{ marginTop: 10 }}>
          <RichTextEditor value={draft} onChange={setDraft} minHeight={80} />
          {draftMedia.length > 0 && (
            <div className="composer__media">
              {draftMedia.map((url) => (
                <span key={url}>
                  {isVideo(url) ? <video src={url} controls muted /> : <img src={url} alt="" />}
                  <button aria-label="Retirer le média" onClick={() => setDraftMedia(draftMedia.filter((m) => m !== url))}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="composer__bar" style={{ marginTop: 8 }}>
            <Upload accept="image/*" showUploadList={false} beforeUpload={(f) => addMedia(f, false)} multiple>
              <Button type="text" size="small" icon={<PictureOutlined />}>
                Photo
              </Button>
            </Upload>
            <Upload accept="video/*" showUploadList={false} beforeUpload={(f) => addMedia(f, true)} multiple>
              <Button type="text" size="small" icon={<VideoCameraOutlined />}>
                Vidéo
              </Button>
            </Upload>
            <div style={{ flex: 1 }} />
            <Button type="primary" size="small" onClick={saveEdit}>
              Enregistrer
            </Button>
            <Button size="small" onClick={() => setEditing(false)}>
              Annuler
            </Button>
          </div>
        </div>
      ) : (
        post.text && <RichText html={post.text} className="post__text" />
      )}

      {post.media.length > 0 && !editing && (
        <>
          {post.media.length === 1 ? (
            <div className="post__media post__media--single">{tile(post.media[0], post.media[0])}</div>
          ) : (
            <div className={`post__media post__media--collage post__media--${Math.min(post.media.length, 3)}`}>
              <button type="button" className="media-tile media-tile--first" onClick={() => setGallery(true)}>
                {tile(post.media[0], post.media[0])}
              </button>
              <button type="button" className="media-tile" onClick={() => setGallery(true)}>
                {tile(post.media[1], post.media[1])}
              </button>
              <button type="button" className="media-tile media-tile--more" onClick={() => setGallery(true)}>
                {post.media[2] ? tile(post.media[2], post.media[2]) : <span className="media-tile__empty">Brouillon</span>}
                {post.media.length > 2 && <span className="media-tile__count">+{post.media.length - 2}</span>}
              </button>
            </div>
          )}
          <Modal open={gallery} onCancel={() => setGallery(false)} footer={null} width={720} title="Photos et vidéos">
            <div className="post-gallery">
              {post.media.map((url, i) => (
                <div key={url} className="post-gallery__item">
                  {tile(url, `${url}-${i}`)}
                  <div className="post-gallery__actions">
                    <button type="button" onClick={() => react("love")}>
                      ❤️ Réagir
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGallery(false);
                        setShowComments(true);
                      }}
                    >
                      💬 Commenter
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Modal>
        </>
      )}

      {post.persons.length > 0 && (
        <p className="years" style={{ margin: "10px 0 0" }}>
          Avec{" "}
          {post.persons.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ", "}
              <Link to={`/personnes/${p.id}`}>{p.display_name}</Link>
            </span>
          ))}
        </p>
      )}

      {post.poll && (
        <div className="poll">
          {post.poll.map((o) => {
            const share = totalVotes ? Math.round((o.votes / totalVotes) * 100) : 0;
            return (
              <button key={o.id} className={`poll__option${post.my_vote === o.id ? " poll__option--mine" : ""}`} onClick={() => vote(o.id)}>
                <span className="poll__fill" style={{ width: `${share}%` }} />
                <span className="poll__label">{o.label}</span>
                <span className="poll__share">{share} %</span>
              </button>
            );
          })}
          <p className="years" style={{ margin: 0 }}>
            {totalVotes} vote{totalVotes > 1 ? "s" : ""}
          </p>
        </div>
      )}

      <footer className="post__actions">
        {REACTIONS.map((r) => (
          <button
            key={r.key}
            className={`reaction${post.my_reaction === r.key ? " reaction--mine" : ""}`}
            onClick={() => react(r.key)}
            aria-label={r.label}
            title={r.label}
          >
            {r.emoji}
            {post.reactions[r.key] ? <span>{post.reactions[r.key]}</span> : null}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <Button type="text" size="small" onClick={() => setShowComments(!showComments)}>
          {post.comments_count ? `${post.comments_count} commentaire${post.comments_count > 1 ? "s" : ""}` : "Commenter"}
        </Button>
      </footer>

      {showComments && (
        <Comments postId={post.id} onCount={(n) => onChange({ ...post, comments_count: n })} />
      )}

      <Modal
        open={reporting}
        title="Signaler cette publication"
        okText="Signaler"
        cancelText="Annuler"
        okButtonProps={{ disabled: reason.trim().length < 2 }}
        onOk={report}
        onCancel={() => setReporting(false)}
      >
        <Input.TextArea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Pourquoi ce message pose-t-il problème ?" autoSize={{ minRows: 2 }} />
      </Modal>
    </article>
  );
}

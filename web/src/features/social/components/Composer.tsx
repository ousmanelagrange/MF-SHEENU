import { CloseOutlined, PictureOutlined, UserAddOutlined, VideoCameraOutlined } from "@ant-design/icons";
import { App, Button, Segmented, Select, Tag, Upload } from "antd";
import { useEffect, useState } from "react";
import { Avatar, PersonPicker } from "../../../components/Person";
import { api } from "../../../lib/api";
import { useFamily } from "../../../lib/family";
import type { PersonSummary, Post } from "../../../types";
import { LIFE_EVENTS, isVideo, uploadImage, uploadMedia } from "../format";
import { RichTextEditor, sanitizeRichText } from "./RichTextEditor";

type Kind = Post["kind"];

const asText = (html: string) => sanitizeRichText(html).replace(/<[^>]*>/g, " ").trim();

export function Composer({
  me,
  initialKind = "post",
  onPosted,
  onCancel,
}: {
  me: PersonSummary | null;
  initialKind?: Kind;
  onPosted: (p: Post) => void;
  onCancel?: () => void;
}) {
  const { message } = App.useApp();
  const { family } = useFamily();
  const canAnnounce = family?.role === "admin" || family?.role === "secretary";
  const [kind, setKind] = useState<Kind>(initialKind);
  const [text, setText] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const [persons, setPersons] = useState<PersonSummary[]>([]);
  const [tagging, setTagging] = useState(false);
  const [lifeEvent, setLifeEvent] = useState("birth");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [busy, setBusy] = useState(false);

  useEffect(() => setKind(initialKind), [initialKind]);

  const reset = () => {
    setKind(initialKind);
    setText("");
    setMedia([]);
    setPersons([]);
    setTagging(false);
    setOptions(["", ""]);
  };

  const publish = async () => {
    setBusy(true);
    try {
      const post = await api<Post>("/posts", {
        method: "POST",
        body: {
          kind,
          text: sanitizeRichText(text),
          media,
          person_ids: persons.map((p) => p.id),
          life_event: kind === "life_event" ? lifeEvent : null,
          poll_options: kind === "poll" ? options : [],
        },
      });
      onPosted(post);
      reset();
      onCancel?.();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const addMedia = async (file: File, video: boolean) => {
    try {
      const url = video ? await uploadMedia(file) : await uploadImage(file);
      setMedia((m) => [...m, url]);
    } catch (e) {
      message.error((e as Error).message);
    }
    return false;
  };

  return (
    <div className="composer composer--detail">
      <div style={{ display: "flex", gap: 12 }}>
        {me && <Avatar person={me} size={40} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <Segmented
            size="small"
            value={kind}
            onChange={(v) => setKind(v as Kind)}
            options={[
              { label: "Publication", value: "post" },
              { label: "Annonce de vie", value: "life_event" },
              { label: "Sondage", value: "poll" },
              ...(canAnnounce ? [{ label: "Annonce officielle", value: "announcement" }] : []),
            ]}
            style={{ marginBottom: 10 }}
          />
          {kind === "life_event" && (
            <Select
              value={lifeEvent}
              onChange={setLifeEvent}
              style={{ width: 200, marginBottom: 10, display: "block" }}
              options={Object.entries(LIFE_EVENTS).map(([value, label]) => ({ value, label }))}
            />
          )}
          <RichTextEditor
            value={text}
            onChange={setText}
            placeholder={
              kind === "poll"
                ? "Votre question"
                : kind === "announcement"
                  ? "Annonce du bureau à toute la famille"
                  : "Une nouvelle à partager avec la famille ?"
            }
          />
          {kind === "poll" && (
            <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
              {options.map((o, i) => (
                <input
                  key={i}
                  className="poll-input"
                  value={o}
                  placeholder={`Choix ${i + 1}`}
                  onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
                />
              ))}
              {options.length < 10 && (
                <Button type="dashed" size="small" onClick={() => setOptions([...options, ""])}>
                  Ajouter un choix
                </Button>
              )}
            </div>
          )}
          {media.length > 0 && (
            <div className="composer__media">
              {media.map((url) => (
                <span key={url}>
                  {isVideo(url) ? <video src={url} controls muted /> : <img src={url} alt="" />}
                  <button aria-label="Retirer le média" onClick={() => setMedia(media.filter((m) => m !== url))}>
                    <CloseOutlined />
                  </button>
                </span>
              ))}
            </div>
          )}
          {(tagging || persons.length > 0 || kind === "life_event") && (
            <div style={{ marginTop: 8 }}>
              {persons.map((p) => (
                <Tag key={p.id} closable onClose={() => setPersons(persons.filter((x) => x.id !== p.id))}>
                  {p.display_name}
                </Tag>
              ))}
              <PersonPicker
                placeholder={kind === "life_event" ? "Personne concernée" : "Identifier quelqu'un"}
                style={{ marginTop: 6 }}
                value={null}
                onChange={(_, person) => person && !persons.some((x) => x.id === person.id) && setPersons([...persons, person])}
              />
            </div>
          )}
          <div className="composer__bar">
            <Upload accept="image/*" showUploadList={false} beforeUpload={(f) => addMedia(f, false)} multiple>
              <Button type="text" icon={<PictureOutlined />}>
                Photo
              </Button>
            </Upload>
            <Upload accept="video/*" showUploadList={false} beforeUpload={(f) => addMedia(f, true)} multiple>
              <Button type="text" icon={<VideoCameraOutlined />}>
                Vidéo
              </Button>
            </Upload>
            {!tagging && kind !== "life_event" && (
              <Button type="text" icon={<UserAddOutlined />} onClick={() => setTagging(true)}>
                Identifier
              </Button>
            )}
            <div style={{ flex: 1 }} />
            {onCancel && (
              <Button onClick={onCancel} disabled={busy}>
                Annuler
              </Button>
            )}
            <Button type="primary" loading={busy} disabled={!asText(text) && media.length === 0} onClick={publish}>
              Publier
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

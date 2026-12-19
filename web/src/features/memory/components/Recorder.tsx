// Enregistrer la voix d'un ancien directement depuis le navigateur (ordinateur ou téléphone),
// ou choisir un ou plusieurs fichiers audio/vidéo déjà enregistrés (WhatsApp, dictaphone…).

import { AudioOutlined, DeleteOutlined, PaperClipOutlined } from "@ant-design/icons";
import { Button, Upload } from "antd";
import { useEffect, useRef, useState } from "react";

export type PickedMedia = { blob: Blob; name: string; preview: string; video: boolean };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Recorder({
  value,
  onChange,
  multiple = false,
}: {
  value: PickedMedia[];
  onChange: (m: PickedMedia[]) => void;
  multiple?: boolean;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), []);
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        const ext = blob.type.includes("mp4") ? "m4a" : "webm";
        const picked = { blob, name: `recit.${ext}`, preview: URL.createObjectURL(blob), video: false };
        onChange(multiple ? [...value, picked] : [picked]);
      };
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setRecording(true);
    } catch {
      setError("Le micro n'est pas accessible. Autorisez-le dans le navigateur, ou envoyez un fichier.");
    }
  };

  const stop = () => {
    recorder.current?.stop();
    setRecording(false);
  };

  const add = (file: File) => {
    const picked = { blob: file, name: file.name, preview: URL.createObjectURL(file), video: file.type.startsWith("video/") };
    onChange(multiple ? [...value, picked] : [picked]);
  };

  return (
    <div className="recorder">
      {value.length > 0 && (
        <div className="recorder__files">
          {value.map((m, i) => (
            <div className="recorder recorder--done" key={`${m.name}-${i}`}>
              {m.video ? <video src={m.preview} controls /> : <audio src={m.preview} controls />}
              <Button
                type="link"
                icon={<DeleteOutlined />}
                onClick={() => onChange(value.filter((_, k) => k !== i))}
              >
                Retirer
              </Button>
            </div>
          ))}
        </div>
      )}
      {recording ? (
        <>
          <span className="recorder__live" aria-live="polite">
            <span className="recorder__dot" /> Enregistrement {clock(seconds)}
          </span>
          <Button onClick={stop}>Arrêter</Button>
        </>
      ) : (
        <>
          <Button icon={<AudioOutlined />} onClick={start}>
            {value.length && multiple ? "Ajouter un enregistrement" : "Enregistrer"}
          </Button>
          <Upload
            accept="audio/*,video/*"
            multiple={multiple}
            showUploadList={false}
            beforeUpload={(file) => {
              add(file as File);
              return false;
            }}
          >
            <Button type="text" icon={<PaperClipOutlined />}>
              {value.length && multiple ? "Ajouter un fichier" : "Choisir un fichier"}
            </Button>
          </Upload>
        </>
      )}
      {error && <p className="recorder__error">{error}</p>}
    </div>
  );
}

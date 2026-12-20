import { useEffect, useRef } from "react";

const ALLOWED = new Set(["b", "strong", "i", "em", "u", "br", "p", "div", "ul", "ol", "li", "span"]);

export function sanitizeRichText(value: string): string {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>/gi, (_, slash: string, name: string) =>
      ALLOWED.has(name.toLowerCase()) ? `<${slash}${name.toLowerCase()}>` : "",
    );
}

export function RichText({ html, className }: { html: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) }} />;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Écrivez…",
  minHeight = 96,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = sanitizeRichText(value);
    }
  }, [value]);

  const emit = () => {
    const html = sanitizeRichText(ref.current?.innerHTML ?? "");
    onChange(html);
    if (ref.current) ref.current.innerHTML = html;
  };

  const run = (command: string, argument?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, argument);
    emit();
  };

  return (
    <div className="rich-editor">
      <div className="rich-editor__toolbar">
        <button type="button" onClick={() => run("bold")} title="Gras">
          <strong>B</strong>
        </button>
        <button type="button" onClick={() => run("italic")} title="Italique">
          <em>I</em>
        </button>
        <button type="button" onClick={() => run("underline")} title="Souligné">
          <u>U</u>
        </button>
        <button type="button" onClick={() => run("insertUnorderedList")} title="Liste">
          • Liste
        </button>
        {"😀 ❤️ 🎉 🙏 👍 🕊️ 👩‍👧‍👦 🇨🇲".split(" ").map((emoji) => (
          <button key={emoji} type="button" onClick={() => run("insertText", emoji)}>
            {emoji}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="rich-editor__input"
        contentEditable
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        suppressContentEditableWarning
        style={{ minHeight }}
        onInput={emit}
        onBlur={emit}
      />
    </div>
  );
}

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
    const el = ref.current;
    if (!el) return;
    const next = sanitizeRichText(value);
    if (el.innerHTML === next) return;
    if (document.activeElement === el && sanitizeRichText(el.innerHTML) === next) return;
    el.innerHTML = next;
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [value]);

  const emit = () => {
    onChange(sanitizeRichText(ref.current?.innerHTML ?? ""));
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
        onPaste={(event) => {
          event.preventDefault();
          document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
          emit();
        }}
        onInput={emit}
        onBlur={emit}
      />
    </div>
  );
}

"use client";

import { useRef, useState } from "react";

export function ClientSnippet({ text }: { text: string }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  return (
    <div className="snippet">
      <textarea ref={area} readOnly rows={18} spellCheck={false} value={text} aria-label="Блок для клиента" />
      <p>
        <button
          className="primary"
          type="button"
          onClick={async () => {
            let ok = false;
            try {
              await navigator.clipboard.writeText(text);
              ok = true;
            } catch {
              const el = area.current;
              if (el) {
                el.focus();
                el.select();
                ok = document.execCommand("copy");
              }
            }
            if (ok) setCopied(true);
          }}
        >
          {copied ? "Скопировано" : "Скопировать"}
        </button>{" "}
        <a className="button" href="/admin/settings/mcp">
          Скачать
        </a>
      </p>
    </div>
  );
}

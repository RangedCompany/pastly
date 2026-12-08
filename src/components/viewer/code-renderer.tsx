"use client";
import { useTranslations } from "@/components/i18n";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import type { ThemedToken } from "shiki";
import { selectedCodeLines, type CodeCaptureInput, type CodeLineRange } from "@/lib/viewer/code-capture";
import { highlightCode, MAX_HIGHLIGHT_LENGTH } from "@/lib/viewer/highlight";
import { CopyButton } from "./copy-button";

const CodeCaptureDialog = dynamic(() => import("./code-capture-dialog"), { ssr: false });

export default function CodeRenderer({
  content,
  language = "text",
  title,
  getCapture,
}: {
  content: string;
  language?: string;
  title?: string;
  getCapture?: () => Pick<CodeCaptureInput, "content" | "range" | "title">;
}) {
  const t = useTranslations();
  const code = useRef<HTMLElement>(null);
  const pointerSelection = useRef<CodeLineRange | undefined>(undefined);
  const [capture, setCapture] = useState<CodeCaptureInput | null>(null);
  const [result, setResult] = useState<{
    source: string;
    language: string;
    tokens: ThemedToken[][];
  } | null>(null);
  useEffect(() => {
    let active = true;
    if (content.length <= MAX_HIGHLIGHT_LENGTH) {
      highlightCode(content, language)
        .then(({ tokens }) => {
          if (active)
            setResult({ source: content, language, tokens });
        })
        .catch(() => {
          /* Plain source remains readable if highlighting fails. */
        });
    }
    return () => {
      active = false;
    };
  }, [content, language]);
  const tokens =
    result?.source === content && result.language === language
      ? result.tokens
      : null;
  const lines = content.split(/\r\n|\r|\n/);

  function previewSelection() {
    const element = code.current;
    const selection = document.getSelection();
    if (!element || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) return;

    const prefix = range.cloneRange();
    prefix.selectNodeContents(element);
    prefix.setEnd(range.startContainer, range.startOffset);
    const start = prefix.toString().length;
    return selectedCodeLines(element.textContent, start, start + range.toString().length);
  }

  return (
    <div className="code-view">
      <div className="render-toolbar">
        <span>{language === "text" ? t("Source") : language}</span>
        <div className="code-actions">
          <CopyButton value={content} />
          <button
            type="button"
            className="button button-secondary"
            aria-haspopup="dialog"
            title={t("Sélectionnez du code dans l’aperçu pour capturer ces lignes.")}
            onPointerDown={() => { pointerSelection.current = previewSelection(); }}
            onClick={(event) => {
              const range = previewSelection() ?? (event.detail ? pointerSelection.current : undefined);
              pointerSelection.current = undefined;
              const input = getCapture?.() ?? { content, title };
              if (range) setCapture({ content, range, title: input.title, language });
              else if (input.content) setCapture({ ...input, language });
            }}
          >
            <Camera size={15} aria-hidden="true" />
            {t("Capture")}
          </button>
        </div>
      </div>
      {content.length > MAX_HIGHLIGHT_LENGTH && (
        <p className="viewer-hint">
          {t(
            "Coloration désactivée au-delà de 30 000 caractères ; source intégrale conservée.",
          )}
        </p>
      )}
      <pre tabIndex={0} aria-label={t("Code source")}>
        <code ref={code}>
          {lines.map((line, i) => (
            <span className="code-line" key={i}>
              {tokens?.[i]?.map((token, j) => (
                <span key={j} style={{ color: token.htmlStyle?.color ?? token.color }}>
                  {token.content}
                </span>
              )) ?? line}
              {i < lines.length - 1 ? "\n" : ""}
            </span>
          ))}
        </code>
      </pre>
      {capture && <CodeCaptureDialog input={capture} onClose={() => setCapture(null)} />}
    </div>
  );
}

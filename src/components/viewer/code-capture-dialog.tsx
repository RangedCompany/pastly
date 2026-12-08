"use client";

import { Clipboard, Download, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ThemedToken } from "shiki";
import { useTranslations } from "@/components/i18n";
import { useColorScheme } from "@/components/theme";
import {
  CAPTURE_BACKGROUNDS,
  CAPTURE_THEMES,
  drawCodeCapture,
  type CaptureAppearance,
  type CodeCaptureInput,
} from "@/lib/viewer/code-capture";
import { downloadBlob } from "@/lib/viewer/download";
import { highlightCode, MAX_HIGHLIGHT_LENGTH } from "@/lib/viewer/highlight";
import styles from "./code-capture.module.css";

const MAX_CAPTURE_LINES = 220;
const DEFAULT_CAPTURE_LINES = 60;
type CaptureTheme = CaptureAppearance["theme"];
type ImageDimensions = NonNullable<ReturnType<typeof drawCodeCapture>>;

export default function CodeCaptureDialog({
  input,
  onClose,
}: {
  input: CodeCaptureInput;
  onClose: () => void;
}) {
  const t = useTranslations();
  const colorScheme = useColorScheme();
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { content, language, title, range } = input;
  const lines = useMemo(() => content.split(/\r\n|\r|\n/), [content]);
  const [first, setFirst] = useState(String(range?.first ?? 1));
  const [last, setLast] = useState(String(range?.last ?? Math.min(lines.length, DEFAULT_CAPTURE_LINES)));
  const [customColor, setCustomColor] = useState("#c8d3df");
  const [themeOverride, setThemeOverride] = useState<CaptureTheme | null>(null);
  const theme = themeOverride ?? (colorScheme === "dark" ? "one-dark-pro" : "github-light");
  const [settings, setSettings] = useState<Omit<CaptureAppearance, "theme">>({
    title: (title || (language === "text" ? "" : language)).slice(0, 120),
    colors: CAPTURE_BACKGROUNDS[0].colors,
    padding: 48,
    fontSize: 16,
    lineNumbers: true,
    windowControls: true,
    shadow: true,
  });
  const appearance = useMemo(() => ({ ...settings, theme }), [settings, theme]);
  const from = Number(first);
  const to = Number(last);
  const validRange = first !== "" && last !== "" && Number.isInteger(from) &&
    Number.isInteger(to) && from >= 1 && to >= from && to <= lines.length;
  const excerpt = useMemo(() => {
    if (!validRange || to - from + 1 > MAX_CAPTURE_LINES) return null;
    const selected = lines.slice(from - 1, to);
    const source = selected.join("\n");
    return source.length <= MAX_HIGHLIGHT_LENGTH ? { selected, source } : null;
  }, [from, to, lines, validRange]);
  // Highlight the full snippet when possible so that a cropped range retains its syntax context.
  const highlightFull = content.length <= MAX_HIGHLIGHT_LENGTH;
  const highlightSource = highlightFull ? content : excerpt?.source;
  const [highlighted, setHighlighted] = useState<{
    source: string;
    theme: CaptureTheme;
    tokens?: ThemedToken[][];
  }>();
  const currentHighlight = highlighted?.source === highlightSource &&
    highlighted?.theme === theme ? highlighted : undefined;
  const frame = useMemo(() => ({ appearance, excerpt, from, currentHighlight }),
    [appearance, excerpt, from, currentHighlight]);
  const [rendered, setRendered] = useState<{
    frame: typeof frame;
    image: ImageDimensions | null;
    lastImage?: ImageDimensions;
  }>();
  const [feedback, setFeedback] = useState<{ frame: typeof frame; message: string }>();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (highlightSource === undefined) return;
    let active = true;
    highlightCode(highlightSource, language, theme)
      .then(({ tokens }) => {
        if (active) setHighlighted({ source: highlightSource, theme, tokens });
      })
      .catch(() => {
        if (active) setHighlighted({ source: highlightSource, theme });
      });
    return () => { active = false; };
  }, [highlightSource, theme, language]);

  useEffect(() => {
    if (!frame.excerpt || !frame.currentHighlight) return;
    const source = frame.excerpt.selected;
    const highlightedLines = frame.currentHighlight.tokens;
    const tokens = highlightFull ? highlightedLines?.slice(frame.from - 1, to) : highlightedLines;
    const request = requestAnimationFrame(() => {
      if (!canvas.current) return;
      let image: ImageDimensions | null = null;
      try {
        image = drawCodeCapture(canvas.current, source, tokens, frame.from, frame.appearance);
      } catch {
        // Keep the last preview visible when the new settings cannot be rendered.
      }
      setRendered((previous) => ({ frame, image, lastImage: image ?? previous?.lastImage }));
    });
    return () => cancelAnimationFrame(request);
  }, [frame, highlightFull, to]);

  const image = rendered?.frame === frame ? rendered.image : undefined;
  const visibleImage = rendered?.lastImage;
  const supportsCopy = typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);

  function update<K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function png() {
    return new Promise<Blob>((resolve, reject) => {
      if (!canvas.current || !image) {
        reject(new Error("Preview unavailable"));
        return;
      }
      canvas.current.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG export failed"));
      }, "image/png");
    });
  }

  async function copyImage() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
      setFeedback({ frame, message: "Image copiée" });
    } catch {
      setFeedback({ frame, message: "Copie indisponible. Téléchargez le PNG." });
    }
  }

  async function downloadImage() {
    try {
      const name = appearance.title.trim().replace(/[<>:"/\\|?*]+/g, "-");
      downloadBlob(await png(), `${name || "pastly-code"}.png`);
    } catch {
      setFeedback({ frame, message: "Impossible d’exporter le PNG." });
    }
  }

  let previewMessage = "";
  if (!validRange) previewMessage = t("Choisissez un début et une fin entre 1 et {count}.", { count: lines.length });
  else if (!excerpt || image === null) previewMessage = t("L’image est trop grande. Réduisez le nombre de lignes ou la taille du texte.");
  else if (!visibleImage) previewMessage = t("Préparation de l’aperçu…");

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="capture-title"
      className={styles.dialog}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className={styles.header}>
        <h2 id="capture-title">{t("Capture de code")}</h2>
        <button type="button" className="icon-button" aria-label={t("Fermer")} onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div className={styles.body}>
        <div className={styles.preview}>
          <div className={styles.stage} data-message={Boolean(previewMessage)}>
            <canvas
              ref={canvas}
              role="img"
              aria-label={t("Aperçu de la capture")}
              className={styles.image}
              style={{ width: visibleImage?.width, aspectRatio: visibleImage ? `${visibleImage.width} / ${visibleImage.height}` : undefined }}
              hidden={!visibleImage}
            />
            {previewMessage && <p role="status">{previewMessage}</p>}
          </div>
          <div className={styles.previewMeta}>
            <span>{t("Aperçu")}</span>
            {visibleImage && (
              <span>{visibleImage.pixelWidth} × {visibleImage.pixelHeight} px</span>
            )}
          </div>
        </div>
        <div className={styles.settings}>
          <label className={styles.field}>
            <span>{t("Thème")}</span>
            <select
              value={themeOverride ?? "pastly"}
              onChange={(event) => setThemeOverride(event.target.value === "pastly" ? null : event.target.value as CaptureTheme)}
            >
              <option value="pastly">{t("Selon Pastly")} · {CAPTURE_THEMES[theme].label}</option>
              {Object.entries(CAPTURE_THEMES).map(([id, theme]) => (
                <option key={id} value={id}>{theme.label}</option>
              ))}
            </select>
          </label>
          <fieldset className={styles.field}>
            <legend>{t("Arrière-plan")}</legend>
            <div className={styles.swatches}>
              {CAPTURE_BACKGROUNDS.map(({ label, colors }) => (
                <button
                  key={label}
                  type="button"
                  className={`${styles.swatch} ${colors.length === 0 ? styles.transparent : ""}`}
                  style={{ background: colors.length === 2 ? `linear-gradient(135deg, ${colors.join(", ")})` : colors[0] }}
                  title={t(label)}
                  aria-label={t(label)}
                  aria-pressed={appearance.colors === colors}
                  onClick={() => update("colors", colors)}
                />
              ))}
              <input
                type="color"
                className={styles.color}
                value={customColor}
                aria-label={t("Couleur personnalisée")}
                title={t("Couleur personnalisée")}
                onChange={(event) => {
                  setCustomColor(event.target.value);
                  update("colors", [event.target.value]);
                }}
              />
            </div>
          </fieldset>
          <label className={styles.field}>
            <span>{t("Titre")}</span>
            <input maxLength={120} value={appearance.title} onChange={(event) => update("title", event.target.value)} />
          </label>
          <fieldset className={styles.field}>
            <legend>{t("Lignes à capturer")}</legend>
            <div className={styles.lineRange}>
              <label>
                {t("Début")}
                <input type="number" min="1" max={lines.length} value={first} onChange={(event) => setFirst(event.target.value)} />
              </label>
              <label>
                {t("Fin")}
                <input type="number" min="1" max={lines.length} value={last} onChange={(event) => setLast(event.target.value)} />
              </label>
            </div>
          </fieldset>
          <label className={styles.slider}>
            <span>{t("Marge")} <span>{appearance.padding} px</span></span>
            <input type="range" min="0" max="100" value={appearance.padding} onChange={(event) => update("padding", event.target.valueAsNumber)} />
          </label>
          <label className={styles.slider}>
            <span>{t("Taille du texte")} <span>{appearance.fontSize} px</span></span>
            <input type="range" min="12" max="28" value={appearance.fontSize} onChange={(event) => update("fontSize", event.target.valueAsNumber)} />
          </label>
          <div className={styles.checkboxes}>
            {([
              ["lineNumbers", t("Numéros de ligne")],
              ["windowControls", t("Boutons de fenêtre")],
              ["shadow", t("Ombre")],
            ] as const).map(([key, label]) => (
              <label key={key}>
                <input type="checkbox" checked={appearance[key]} onChange={(event) => update(key, event.target.checked)} />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>
      <footer className={styles.footer}>
        <span role="status">{feedback?.frame === frame ? t(feedback.message) : ""}</span>
        <div className={styles.actions}>
          {supportsCopy && (
            <button type="button" className="button button-secondary" disabled={!image} onClick={copyImage}>
              <Clipboard size={16} aria-hidden="true" /> {t("Copier l’image")}
            </button>
          )}
          <button type="button" className="button button-primary" disabled={!image} onClick={downloadImage}>
            <Download size={16} aria-hidden="true" /> {t("Télécharger le PNG")}
          </button>
        </div>
      </footer>
    </dialog>,
    document.body,
  );
}

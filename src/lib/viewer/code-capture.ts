import type { BundledTheme, ThemedToken } from "shiki";

export type CodeLineRange = { first: number; last: number };

export type CodeCaptureInput = {
  content: string;
  language: string;
  title?: string;
  range?: CodeLineRange;
};

export function selectedCodeLines(source: string, start: number, end: number): CodeLineRange | undefined {
  if (start >= end) return undefined;
  return {
    first: source.slice(0, start).split("\n").length,
    last: source.slice(0, end - 1).split("\n").length,
  };
}

export const CAPTURE_THEMES = {
  "one-dark-pro": { label: "One Dark Pro", background: "#282c34", text: "#abb2bf", gutter: "#87909f" },
  dracula: { label: "Dracula", background: "#282a36", text: "#f8f8f2", gutter: "#a4accf" },
  "github-dark": { label: "GitHub Dark", background: "#24292e", text: "#e1e4e8", gutter: "#939ea7" },
  "github-light": { label: "GitHub Light", background: "#fff", text: "#24292e", gutter: "#656d76" },
} satisfies Partial<Record<BundledTheme, {
  label: string;
  background: string;
  text: string;
  gutter: string;
}>>;

export const CAPTURE_BACKGROUNDS = [
  { label: "Aurore", colors: ["#ee76aa", "#7653dc"] },
  { label: "Pastly", colors: ["#e8efb5", "#72a98d"] },
  { label: "Givre", colors: ["#cff6ec", "#6eace3"] },
  { label: "Sable", colors: ["#ffe8b7", "#ee987c"] },
  { label: "Ardoise", colors: ["#c8d3df"] },
  { label: "Transparent", colors: [] },
];

export type CaptureAppearance = {
  title: string;
  theme: keyof typeof CAPTURE_THEMES;
  colors: readonly string[];
  padding: number;
  fontSize: number;
  lineNumbers: boolean;
  windowControls: boolean;
  shadow: boolean;
};

const CODE_FONT = '"Cascadia Mono", "SFMono-Regular", Consolas, Menlo, "Liberation Mono", monospace';
const TITLE_FONT = '"Segoe UI", system-ui, sans-serif';

function expandTabs(tokens: ThemedToken[]) {
  let column = 0;
  return tokens.map((token) => {
    let content = "";
    for (const char of token.content) {
      if (char === "\t") {
        const spaces = 2 - (column % 2);
        content += " ".repeat(spaces);
        column += spaces;
      } else {
        content += char;
        column++;
      }
    }
    return { ...token, content };
  });
}

export function drawCodeCapture(
  canvas: HTMLCanvasElement,
  source: readonly string[],
  tokens: ThemedToken[][] | undefined,
  firstLine: number,
  appearance: CaptureAppearance,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const { title, theme, colors, padding, fontSize, lineNumbers, windowControls, shadow } = appearance;
  const palette = CAPTURE_THEMES[theme];
  const inset = 24;
  const rowHeight = Math.ceil(fontSize * 1.55);
  const headerHeight = title || windowControls ? 38 : 0;
  const lineFont = `${fontSize}px ${CODE_FONT}`;

  ctx.font = lineFont;
  const numberWidth = lineNumbers ? ctx.measureText(String(firstLine + source.length - 1)).width : 0;
  const gutter = lineNumbers ? numberWidth + 18 : 0;
  const rows = source.map((line, index) => {
    const runs = expandTabs(tokens?.[index] ?? [{ content: line, offset: 0 }]);
    let width = 0;
    const parts = runs.map(({ content, color, fontStyle }) => {
      const style = fontStyle && fontStyle > 0 ? fontStyle : 0;
      const font = `${style & 1 ? "italic " : ""}${style & 2 ? "bold " : ""}${lineFont}`;
      ctx.font = font;
      const part = { content, color, font, offset: width };
      width += ctx.measureText(content).width;
      return part;
    });
    return { parts, width };
  });
  const codeWidth = Math.max(...rows.map((row) => row.width));
  const titleFont = `500 ${Math.max(12, fontSize - 1)}px ${TITLE_FONT}`;
  ctx.font = titleFont;
  const titleWidth = title ? ctx.measureText(title).width + (windowControls ? 146 : 48) : 0;
  const cardWidth = Math.ceil(Math.max(280, codeWidth + gutter + inset * 2 + 2, titleWidth));
  const cardHeight = inset * 2 + headerHeight + rowHeight * source.length;
  const width = cardWidth + padding * 2;
  const height = cardHeight + padding * 2;
  if (width > 4096 || height > 4096 || width * height > 12_000_000) return null;

  const scale = Math.min(2, 4096 / width, 4096 / height, Math.sqrt(12_000_000 / (width * height)));
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  if (colors.length) {
    if (colors.length === 1) {
      ctx.fillStyle = colors[0];
    } else {
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color));
      ctx.fillStyle = gradient;
    }
    ctx.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
  }

  ctx.save();
  if (shadow && padding > 0) {
    ctx.shadowColor = "rgba(12, 16, 24, 0.42)";
    ctx.shadowBlur = Math.min(28, padding * 0.65) * scale;
    ctx.shadowOffsetY = Math.min(16, padding / 3) * scale;
  }
  ctx.fillStyle = palette.background;
  ctx.beginPath();
  ctx.roundRect(padding, padding, cardWidth, cardHeight, 13);
  ctx.fill();
  ctx.restore();

  if (windowControls) {
    ["#ff625e", "#ffbd44", "#28c840"].forEach((color, index) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(padding + inset + 5.5 + index * 18, padding + 27, 5.5, 0, 2 * Math.PI);
      ctx.fill();
    });
  }
  ctx.textBaseline = "middle";
  if (title) {
    ctx.fillStyle = palette.text;
    ctx.font = titleFont;
    ctx.textAlign = "center";
    ctx.fillText(title, padding + cardWidth / 2, padding + 27);
  }

  ctx.textAlign = "left";
  const left = padding + inset;
  rows.forEach(({ parts }, index) => {
    const y = padding + inset + headerHeight + rowHeight * (index + 0.5);
    if (lineNumbers) {
      ctx.font = lineFont;
      ctx.fillStyle = palette.gutter;
      ctx.textAlign = "right";
      ctx.fillText(String(firstLine + index), left + numberWidth, y);
      ctx.textAlign = "left";
    }
    for (const { content, color, font, offset } of parts) {
      ctx.font = font;
      ctx.fillStyle = color ?? palette.text;
      ctx.fillText(content, left + gutter + offset, y);
    }
  });
  return { width, height, pixelWidth: canvas.width, pixelHeight: canvas.height };
}

import fontkit from "@pdf-lib/fontkit";
import {
  beginText,
  endText,
  PDFDocument,
  PDFName,
  PDFString,
  rgb,
  setCharacterSpacing,
  type PDFFont,
} from "pdf-lib";
import background from "./assets/layout.pdf?inline";
import regular from "./assets/m400.ttf?inline";
import semibold from "./assets/m600.ttf?inline";
import bold from "./assets/m700.ttf?inline";

export const ink = rgb(0, 0, 0);
export const gray = rgb(138 / 255, 138 / 255, 142 / 255);
export const darkGray = rgb(125 / 255, 125 / 255, 130 / 255);
export const coral = rgb(1, 96 / 255, 101 / 255);
export const white = rgb(1, 1, 1);

type Weight = 400 | 600 | 700;
type Style = {
  weight?: Weight;
  color?: ReturnType<typeof rgb>;
  leading?: number;
  right?: boolean;
  emphasizeStart?: boolean;
};

// Widths in em, matching the template's -2% letter spacing.
function measure(font: PDFFont) {
  const widths = new Map<string, number>();
  return (text: string) => {
    let width = 0;
    for (const char of text) {
      let advance = widths.get(char);
      if (advance === undefined) {
        advance = font.widthOfTextAtSize(char, 1) - 0.02;
        widths.set(char, advance);
      }
      width += advance;
    }
    return width + 0.02;
  };
}

function wrap(text: string, width: number, measureText: (line: string) => number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.trim().split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (measureText(next) <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (measureText(line + char) > width && line) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function createLayout(title: string, locale: string) {
  const doc = await PDFDocument.load(background);
  doc.setTitle(title);
  doc.setLanguage(locale);
  doc.setAuthor("Convertly");
  doc.registerFontkit(fontkit);
  const fonts = new Map<Weight, { font: PDFFont; width: ReturnType<typeof measure> }>();
  for (const [weight, file] of [
    [400, regular],
    [600, semibold],
    [700, bold],
  ] as const) {
    const font = await doc.embedFont(file, { subset: true, features: { liga: false } });
    fonts.set(weight, { font, width: measure(font) });
  }
  const pages = doc.getPages();
  // Coordinates use the original Figma baselines measured from the top left.
  function text(
    page: number,
    value: string,
    x: number,
    baseline: number,
    width: number,
    bottom: number,
    size: number,
    style: Style = {},
  ) {
    const clean = value
      .normalize("NFC")
      .replace(/[\p{Cc}]/gu, (c) => (c === "\n" ? c : " "))
      .trim();
    if (!clean) return;
    const { font, width: measureText } = fonts.get(
      style.emphasizeStart ? 700 : (style.weight ?? 400),
    )!;
    const target = pages[page - 1];
    const spacing = style.leading ?? 1.2;
    let actual = size;
    // Keep the cap height aligned to the top of the original box when shrinking.
    const top = baseline - 0.72 * size;
    let lines = wrap(clean, width / actual, measureText);
    while ((lines.length - 1) * actual * spacing + actual * 0.97 > bottom - top && actual > 1) {
      actual -= 0.5;
      lines = wrap(clean, width / actual, measureText);
    }
    target.pushOperators(beginText(), setCharacterSpacing(-0.02 * actual), endText());
    for (const [index, line] of lines.entries()) {
      const y = target.getHeight() - top - actual * (0.72 + index * spacing);
      const color = style.color ?? ink;
      const prefix =
        style.emphasizeStart && index === 0
          ? line.match(/^(?:[^.!?]{1,22}[.!?](?=\s|$)|\S+)/u)?.[0]
          : "";
      if (prefix) target.drawText(prefix, { x, y, font, size: actual, color });
      const offset = prefix ? (measureText(prefix) - 0.02) * actual : 0;
      target.drawText(line.slice(prefix?.length ?? 0), {
        x: style.right ? x + width - measureText(line) * actual : x + offset,
        y,
        font: style.emphasizeStart ? fonts.get(400)!.font : font,
        size: actual,
        color,
      });
    }
  }
  function link(page: number, x: number, baseline: number, width: number, to: number | URL) {
    const target = pages[page - 1];
    const y = target.getHeight() - baseline;
    const annotation = doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [x, y - 8, x + width, y + 28],
      Border: [0, 0, 0],
      ...(typeof to === "number"
        ? { Dest: [pages[to - 1].ref, PDFName.of("Fit")] }
        : { A: { S: "URI", URI: PDFString.of(to.href) } }),
    });
    target.node.addAnnot(doc.context.register(annotation));
  }
  return { doc, text, link };
}

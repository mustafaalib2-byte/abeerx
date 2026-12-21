// The quiz result as a 1080x1920 story image (Instagram / Snapchat / WhatsApp status).
// Built on the owner's gold palace frame (public/images/quiz/share-frame.webp, made in ChatGPT):
// the personality's picture shows through the arch, the words sit below it. Never a price.
import { Family, FAMILY_LABEL, ResultPersona } from "@/lib/scentQuiz";

const W = 1080;
const H = 1920;
const FRAME = "/images/quiz/share-frame.webp";
// The see-through arch in the frame, and the gold banner at the bottom (pixels at 1080x1920).
const ARCH = { x: 151, y: 244, w: 777, h: 836 };
const BANNER_Y = 1762;
const GOLD = "#f5d58a";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Sets the largest font size (down to `min`) at which `text` fits in `maxWidth`. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, min: number, maxWidth: number) {
  ctx.font = font(size);
  while (size > min && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = font(size);
  }
}

export async function drawShareCard(
  persona: ResultPersona,
  shares: { family: Family; pct: number }[],
  ar: boolean,
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const t = (l: { en: string; ar: string }) => (ar ? l.ar : l.en);
  // The site's own fonts (next/font gives them generated names, kept in CSS variables).
  const css = getComputedStyle(document.body);
  const arabic = css.getPropertyValue("--font-arabic").trim() || "sans-serif";
  const heading = css.getPropertyValue("--font-heading").trim() || "Georgia, serif";
  const body = css.getPropertyValue("--font-sans").trim() || "Arial, sans-serif";
  const serif = ar ? arabic : heading;
  const sans = ar ? arabic : body;
  ctx.direction = ar ? "rtl" : "ltr";
  ctx.textAlign = "center";

  const [art, frame] = await Promise.all([persona.image ? loadImage(persona.image) : null, loadImage(FRAME)]);

  // 1. Black base, then the personality's picture filling the arch
  ctx.fillStyle = "#050403";
  ctx.fillRect(0, 0, W, H);
  if (art) {
    const scale = Math.max(ARCH.w / art.width, ARCH.h / art.height);
    const w = art.width * scale;
    const h = art.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARCH.x, ARCH.y, ARCH.w, ARCH.h);
    ctx.clip();
    ctx.drawImage(art, ARCH.x + (ARCH.w - w) / 2, ARCH.y + (ARCH.h - h) / 2, w, h);
    // darken the bottom of the arch for the label
    const shade = ctx.createLinearGradient(0, ARCH.y + ARCH.h - 260, 0, ARCH.y + ARCH.h);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.85)");
    ctx.fillStyle = shade;
    ctx.fillRect(ARCH.x, ARCH.y, ARCH.w, ARCH.h);
    ctx.restore();
  }

  // 2. The gold frame on top (its arch is see-through)
  if (frame) {
    ctx.drawImage(frame, 0, 0, W, H);
  } else {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.strokeRect(50, 50, W - 100, H - 100);
  }

  const shadow = (on: boolean) => {
    ctx.shadowColor = on ? "rgba(0,0,0,0.9)" : "transparent";
    ctx.shadowBlur = on ? 18 : 0;
  };

  // 3. Inside the arch, at the bottom: the "my hidden personality" label
  shadow(true);
  ctx.fillStyle = GOLD;
  ctx.font = `600 34px ${sans}`;
  ctx.fillText(ar ? "شخصيتي العطرية الخفية" : "MY HIDDEN SCENT PERSONALITY", W / 2, ARCH.y + ARCH.h - 40);

  // 4. Below the divider: name, tagline, the flattering line, scent mix
  ctx.fillStyle = "#ffffff";
  const name = t(persona.name);
  fit(ctx, name, (s) => `bold ${s}px ${serif}`, 100, 56, W - 220);
  ctx.fillText(name, W / 2, 1290);

  ctx.fillStyle = GOLD;
  fit(ctx, t(persona.tagline), (s) => `${s}px ${sans}`, 44, 30, W - 240);
  ctx.fillText(t(persona.tagline), W / 2, 1365);
  shadow(false);

  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = `italic 36px ${serif}`;
  let y = 1450;
  for (const line of wrap(ctx, `“${t(persona.signature)}”`, W - 280).slice(0, 2)) {
    ctx.fillText(line, W / 2, y);
    y += 52;
  }

  // Scent mix in one line: "59% Oud & Amber · 23% Woody & Musky"
  const mix = shares
    .filter((s) => s.pct > 0)
    .slice(0, 2)
    .map((s) => (ar ? `${t(FAMILY_LABEL[s.family])} ‎${s.pct}%‎` : `${s.pct}% ${t(FAMILY_LABEL[s.family])}`))
    .join("  ·  ");
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  fit(ctx, mix, (s) => `${s}px ${sans}`, 32, 24, W - 260);
  ctx.fillText(mix, W / 2, y + 40);

  ctx.fillStyle = GOLD;
  ctx.font = `bold 40px ${sans}`;
  ctx.fillText(ar ? "اكتشف من أنت حقاً 👇" : "Who are you really? 👇", W / 2, 1690);

  // 5. Website on the gold banner, dark letters
  ctx.fillStyle = "#2a1a05";
  ctx.font = `bold 50px ${body}`;
  ctx.direction = "ltr";
  ctx.fillText("abeerx.com/quiz", W / 2, BANNER_Y + 18);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

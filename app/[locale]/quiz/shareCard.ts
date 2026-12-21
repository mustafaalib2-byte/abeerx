// The quiz result as a 1080x1920 story image (Instagram / Snapchat / WhatsApp status).
// Built on the owner's gold palace frame (public/images/quiz/share-frame.webp, made in ChatGPT):
// the personality's picture shows through the arch, the words sit below it. No prices and
// no percentages (owner: people post it to feel proud, so it brags and dares friends instead).
import { say, sayList, type G, type ResultPersona } from "@/lib/scentQuiz";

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
  ar: boolean,
  female = false,
  /** Printed big in the arch: people love seeing their own name on the certificate. */
  person = "",
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const t = (l: G) => say(l, ar, female);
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
    const shade = ctx.createLinearGradient(0, ARCH.y + ARCH.h - (person.trim() ? 420 : 340), 0, ARCH.y + ARCH.h);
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

  // 3. Inside the arch, at the bottom: the label and the "Certified: …" brag line
  shadow(true);
  ctx.font = `italic bold 42px ${serif}`;
  const boast = wrap(ctx, t(persona.boast), ARCH.w - 90).slice(0, 2);
  let y = ARCH.y + ARCH.h - 40 - (boast.length - 1) * 54;
  const who = person.trim();
  ctx.fillStyle = "rgba(245,213,138,0.8)";
  ctx.font = `600 26px ${sans}`;
  if (who) {
    ctx.fillText(ar ? "الشخصية العطرية الخفية لـ" : "THE HIDDEN SCENT PERSONALITY OF", W / 2, y - 138);
    ctx.fillStyle = "#ffffff";
    const whoFont = /[\u0600-\u06FF]/.test(who) ? arabic : heading;
    fit(ctx, who, (s) => `bold ${s}px ${whoFont}`, 72, 40, ARCH.w - 100);
    ctx.fillText(who, W / 2, y - 66);
  } else {
    ctx.fillText(ar ? "شخصيتي العطرية الخفية" : "MY HIDDEN SCENT PERSONALITY", W / 2, y - 62);
  }
  ctx.fillStyle = GOLD;
  ctx.font = `italic bold 42px ${serif}`;
  for (const line of boast) {
    ctx.fillText(line, W / 2, y);
    y += 54;
  }

  // 4. Below the divider: name, tagline, traits, then their personal story in full
  ctx.fillStyle = "#ffffff";
  const name = t(persona.name);
  fit(ctx, name, (s) => `bold ${s}px ${serif}`, 92, 54, W - 220);
  ctx.fillText(name, W / 2, 1222);

  ctx.fillStyle = GOLD;
  fit(ctx, t(persona.tagline), (s) => `${s}px ${sans}`, 38, 26, W - 240);
  ctx.fillText(t(persona.tagline), W / 2, 1282);
  shadow(false);

  const traits = sayList(persona.traits, ar, female).join("  ✦  ");
  ctx.fillStyle = "rgba(245,213,138,0.8)";
  fit(ctx, traits, (s) => `600 ${s}px ${sans}`, 26, 20, W - 260);
  ctx.fillText(traits, W / 2, 1330);

  // The story: as big as fits between the traits and the dare
  const top = 1392;
  const bottom = 1632;
  let size = 34;
  let lines: string[] = [];
  for (; size >= 24; size -= 1) {
    ctx.font = `${size}px ${sans}`;
    lines = wrap(ctx, t(persona.story), W - 250);
    if (lines.length * size * 1.4 <= bottom - top + size) break;
  }
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  y = top;
  for (const line of lines) {
    if (y > bottom) break;
    ctx.fillText(line, W / 2, y);
    y += size * 1.4;
  }

  // The dare that makes their friends take it too
  ctx.fillStyle = GOLD;
  ctx.font = `bold 38px ${sans}`;
  ctx.fillText(ar ? "تظن أنك أندر مني؟ اكتشف 👇" : "Think you're rarer than me? 👇", W / 2, 1700);

  // 5. Website on the gold banner, dark letters
  ctx.fillStyle = "#2a1a05";
  ctx.font = `bold 50px ${body}`;
  ctx.direction = "ltr";
  ctx.fillText("abeerx.com/quiz", W / 2, BANNER_Y + 18);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

// The quiz result as a 1080x1920 story image (Instagram / Snapchat / WhatsApp status).
// Drawn in the browser, no photos (so nothing can block the canvas) and never a price.
import { Family, FAMILY_COLOR, FAMILY_LABEL, ResultPersona } from "@/lib/scentQuiz";

const W = 1080;
const H = 1920;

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

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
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

  // Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, persona.gradient[0]);
  bg.addColorStop(1, persona.gradient[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 640, 50, W / 2, 640, 600);
  glow.addColorStop(0, "rgba(255,215,140,0.35)");
  glow.addColorStop(1, "rgba(255,215,140,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Artwork (our own file, so the canvas can still be saved), shaded so the words read well.
  // With artwork, the picture fills the upper half on its own and the words sit below it.
  const img = persona.image ? await loadImage(persona.image) : null;
  if (img) {
    const scale = Math.max(W / img.width, H / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2 - 300, w, h);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "rgba(0,0,0,0.6)");
    shade.addColorStop(0.18, "rgba(0,0,0,0.1)");
    shade.addColorStop(0.45, "rgba(0,0,0,0.15)");
    shade.addColorStop(0.6, "rgba(0,0,0,0.85)");
    shade.addColorStop(1, "rgba(0,0,0,0.95)");
    ctx.fillStyle = shade;
      ctx.fillRect(0, 0, W, H);
  }

  // Frame
  ctx.strokeStyle = "rgba(255,215,140,0.6)";
  ctx.lineWidth = 4;
  ctx.strokeRect(50, 50, W - 100, H - 100);

  ctx.fillStyle = "#f5d58a";
  ctx.font = `bold 54px ${serif}`;
  ctx.fillText("ABEERX", W / 2, 190);

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `36px ${sans}`;
  ctx.fillText(ar ? "شخصيتي العطرية الخفية" : "MY HIDDEN SCENT PERSONALITY", W / 2, img ? 260 : 330);

  // Without artwork the emoji is the picture; with it, everything moves down under the art.
  const top = img ? 310 : 0;
  if (!img) {
    ctx.font = `220px ${sans}`;
    ctx.fillText(persona.emoji, W / 2, 640);
  }

  ctx.fillStyle = "#ffffff";
  // Long names ("The Midnight Charmer") shrink to fit inside the frame.
  let size = 104;
  ctx.font = `bold ${size}px ${serif}`;
  while (size > 60 && ctx.measureText(t(persona.name)).width > W - 200) {
    size -= 4;
    ctx.font = `bold ${size}px ${serif}`;
  }
  ctx.fillText(t(persona.name), W / 2, 820 + top);

  ctx.fillStyle = "#f5d58a";
  ctx.font = `44px ${sans}`;
  ctx.fillText(t(persona.tagline), W / 2, 900 + top);

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `italic 40px ${serif}`;
  let y = 990 + top;
  for (const line of wrap(ctx, `“${t(persona.smellsLike)}”`, W - 240)) {
    ctx.fillText(line, W / 2, y);
    y += 56;
  }

  // Scent DNA bars
  y += img ? 30 : 50;
  ctx.font = `bold 34px ${sans}`;
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText(ar ? "الحمض النووي العطري" : "MY SCENT DNA", W / 2, y);
  y += 50;
  const left = 160;
  const barW = W - 320;
  for (const s of shares.filter((r) => r.pct > 0).slice(0, img ? 2 : 4)) {
    ctx.font = `34px ${sans}`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = ar ? "right" : "left";
    ctx.fillText(t(FAMILY_LABEL[s.family]), ar ? left + barW : left, y + 30);
    ctx.textAlign = ar ? "left" : "right";
    ctx.fillText(`${s.pct}%`, ar ? left : left + barW, y + 30);
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(left, y + 50, barW, 18);
    ctx.fillStyle = FAMILY_COLOR[s.family];
    const w = (barW * s.pct) / 100;
    ctx.fillRect(ar ? left + barW - w : left, y + 50, w, 18);
    y += img ? 88 : 105;
  }
  ctx.textAlign = "center";

  // Call to action
  ctx.fillStyle = "#f5d58a";
  ctx.font = `bold 46px ${sans}`;
  ctx.fillText(ar ? "اكتشف شخصيتك أنت 👇" : "What's yours? Take the quiz 👇", W / 2, H - (img ? 170 : 230));
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 58px ${sans}`;
  ctx.fillText("abeerx.com/quiz", W / 2, H - (img ? 95 : 150));

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

// The quiz result as a 1080x1920 story image (Instagram / Snapchat / WhatsApp status).
// Drawn in the browser, no photos (so nothing can block the canvas) and never a price.
import { Family, FAMILY_COLOR, FAMILY_LABEL, Personality } from "@/lib/scentQuiz";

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

export async function drawShareCard(
  persona: Personality,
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

  // Frame
  ctx.strokeStyle = "rgba(255,215,140,0.6)";
  ctx.lineWidth = 4;
  ctx.strokeRect(50, 50, W - 100, H - 100);

  ctx.fillStyle = "#f5d58a";
  ctx.font = `bold 54px ${serif}`;
  ctx.fillText("ABEERX", W / 2, 190);

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `36px ${sans}`;
  ctx.fillText(ar ? "شخصيتي العطرية الخفية" : "MY HIDDEN SCENT PERSONALITY", W / 2, 330);

  ctx.font = `220px ${sans}`;
  ctx.fillText(persona.emoji, W / 2, 640);

  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 104px ${serif}`;
  ctx.fillText(t(persona.name), W / 2, 820);

  ctx.fillStyle = "#f5d58a";
  ctx.font = `44px ${sans}`;
  ctx.fillText(t(persona.tagline), W / 2, 910);

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `italic 40px ${serif}`;
  let y = 1020;
  for (const line of wrap(ctx, `“${t(persona.smellsLike)}”`, W - 240)) {
    ctx.fillText(line, W / 2, y);
    y += 56;
  }

  // Scent DNA bars
  y += 50;
  ctx.font = `bold 34px ${sans}`;
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText(ar ? "الحمض النووي العطري" : "MY SCENT DNA", W / 2, y);
  y += 50;
  const left = 160;
  const barW = W - 320;
  for (const s of shares.filter((r) => r.pct > 0).slice(0, 4)) {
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
    y += 105;
  }
  ctx.textAlign = "center";

  // Call to action
  ctx.fillStyle = "#f5d58a";
  ctx.font = `bold 46px ${sans}`;
  ctx.fillText(ar ? "اكتشف شخصيتك أنت 👇" : "What's yours? Take the quiz 👇", W / 2, H - 230);
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 58px ${sans}`;
  ctx.fillText("abeerx.com/quiz", W / 2, H - 150);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

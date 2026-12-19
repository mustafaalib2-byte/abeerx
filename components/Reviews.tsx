// Customer reviews on the home page (from the Baker's website). Only real ratings that
// customers sent from their "Rate your order" link (abeerx/orderFeedback, see
// app/[locale]/review): 4 and 5 stars with a comment, newest first, minus any the owner
// hid (hide: true). Nothing is shown until there is at least one.

type Feedback = { rating?: number; feedback?: string; name?: string; at?: number; hide?: boolean };

const DB_URL = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || "https://abeerx-final-default-rtdb.firebaseio.com";

async function getReviews(): Promise<Feedback[]> {
  try {
    const res = await fetch(`${DB_URL}/abeerx/orderFeedback.json`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data || typeof data !== "object") return [];
    return (Object.values(data) as Feedback[])
      .filter((f) => f && !f.hide && Number(f.rating) >= 4 && typeof f.feedback === "string" && f.feedback.trim().length >= 3)
      .sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
      .slice(0, 12);
  } catch {
    return [];
  }
}

export default async function Reviews({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const reviews = await getReviews();
  if (reviews.length === 0) return null;
  return (
    <section className="py-14 md:py-20 border-t border-border px-4">
      <div className="container mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-serif mb-4 text-foreground">{ar ? "آراء عملائنا" : "What Our Customers Say"}</h2>
          <div className="w-16 h-[1px] bg-ring mx-auto" />
        </div>
        <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4">
          {reviews.map((r, i) => (
            <figure key={i} className="snap-start shrink-0 w-[80%] sm:w-[45%] lg:w-[30%] border border-border bg-card p-6 flex flex-col">
              <div className="text-ring text-lg mb-3" dir="ltr" aria-label={`${r.rating} / 5`}>
                {"★".repeat(Math.round(Number(r.rating)))}
                <span className="text-border">{"★".repeat(5 - Math.round(Number(r.rating)))}</span>
              </div>
              <blockquote className="text-sm text-foreground leading-relaxed flex-1">“{r.feedback!.trim()}”</blockquote>
              <figcaption className="mt-4 text-xs uppercase tracking-widest text-muted-foreground">
                {r.name?.trim() || (ar ? "عميل ABEERX" : "ABEERX customer")}
                <span className="normal-case tracking-normal"> · {ar ? "طلب مؤكد" : "Verified order"}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

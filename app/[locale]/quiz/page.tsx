import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
import { ProductService } from "@/services/ProductService";
import { quizCandidates, QUIZ_HOOK } from "@/lib/scentQuiz";
import QuizClient from "./QuizClient";

// Same rebuild pace as the home page (each rebuild counts against the hosting plan).
export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const ar = locale === "ar";
  const title = ar ? "اختبار الشخصية العطرية | ABEERX" : "Scent Personality Quiz | ABEERX";
  const description = ar
    ? "7 أسئلة ممتعة في دقيقة واحدة تكشف شخصيتك العطرية الخفية والعطور التي تناسبك."
    : "7 fun questions, 60 seconds: discover your hidden scent personality and the perfumes that match you.";
  return {
    title,
    description,
    alternates: pageAlternates(locale, "/quiz"),
    openGraph: {
      title: ar ? QUIZ_HOOK.ar : QUIZ_HOOK.en,
      description,
      siteName: "ABEERX",
      images: [{ url: "/images/quiz/og-quiz.jpg", width: 1200, height: 630, alt: "ABEERX scent personality quiz" }],
    },
    twitter: { card: "summary_large_image", images: ["/images/quiz/og-quiz.jpg"] },
  };
}

export default async function QuizPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  // A few dozen in-stock perfumes per personality, with their scent profile (no prices).
  const candidates = quizCandidates(await ProductService.getAllProducts());
  return <QuizClient locale={locale} candidates={candidates} />;
}

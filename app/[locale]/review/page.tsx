import type { Metadata } from "next";
import ReviewClient from "./ReviewClient";

// A customer's private link to rate their order (?o=<order key>). Never in Google.
export const metadata: Metadata = {
  title: "Rate your order | ABEERX",
  robots: { index: false, follow: false },
};

export default async function ReviewPage({
  params, searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ o?: string | string[] }>;
}) {
  const { locale } = await params;
  const { o } = await searchParams;
  const k = typeof o === "string" ? o : "";
  return <ReviewClient locale={locale} orderKey={/^[A-Za-z0-9_-]{10,40}$/.test(k) ? k : ""} />;
}

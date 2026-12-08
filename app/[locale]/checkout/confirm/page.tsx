import type { Metadata } from "next";
import ConfirmClient from "./ConfirmClient";

// The customer's own "confirm your order" page, opened from the WhatsApp link the POS sends.
export const metadata: Metadata = {
  title: "Confirm your order | ABEERX",
  robots: { index: false, follow: false },
};

export default async function ConfirmOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ o?: string; k?: string }>;
}) {
  const { locale } = await params;
  const { o = "", k = "" } = await searchParams;
  return <ConfirmClient locale={locale} orderKey={String(o)} confirmKey={String(k)} />;
}

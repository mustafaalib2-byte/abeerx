import type { Metadata } from "next";
import TrackView from "./TrackView";

// A customer's link to follow their delivery (sent by the driver on WhatsApp).
// Private to whoever has the link: never shown in Google.
export const metadata: Metadata = {
  title: "Your delivery · ABEERX",
  robots: { index: false, follow: false },
};

export default async function TrackPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <TrackView trackKey={key} />;
}

import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "../tools.css";

// Delivery drivers' phone app (from the Baker's website): a tool, not part of the shop,
// never shown in Google. Its own root layout, so it has no shop header, cart or footer.
const inter = Inter({ subsets: ["latin"], variable: "--font-tools" });

export const metadata: Metadata = {
  title: "Driver · ABEERX",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "ABEERX Driver", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#b8902f",
};

export default function DriverLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} antialiased min-h-screen`}>{children}</body>
    </html>
  );
}

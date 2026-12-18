import { Inter } from "next/font/google";
import "../tools.css";

// Customer delivery tracking link (from the Baker's website). Its own root layout, so it
// has no shop header, cart or footer.
const inter = Inter({ subsets: ["latin"], variable: "--font-tools" });

export default function TrackLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} antialiased min-h-screen`}>{children}</body>
    </html>
  );
}

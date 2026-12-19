import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import StaffGate from "./StaffGate";
import PhotoZoom from "./PhotoZoom";
import "../tools.css";

// Staff phone pages (from the Baker's website): not part of the shop, never shown in Google.
// Every page needs a staff login made in the POS (Staff tab). Own root layout: no shop chrome.
const inter = Inter({ subsets: ["latin"], variable: "--font-tools" });

export const metadata: Metadata = {
  title: "Staff · ABEERX",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "ABEERX Staff", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#b8902f",
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} antialiased min-h-screen`}>
        <StaffGate>
          {children}
          <PhotoZoom />
        </StaffGate>
      </body>
    </html>
  );
}

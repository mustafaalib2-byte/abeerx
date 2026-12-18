"use client";

import { useEffect } from "react";
import { captureAdClick } from "@/lib/adSource";

// Saves the Google Ads click id (gclid) from the landing URL, so the order can be marked
// "From Ads" in the POS. Renders nothing.
export function AdClickTracker() {
  useEffect(() => {
    captureAdClick();
  }, []);
  return null;
}

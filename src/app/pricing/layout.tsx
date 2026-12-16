import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tuition Fees & Monthly Plans",
  description: "Affordable monthly tuition plans for 1-on-1 online Quran classes with multi-currency pricing and sibling discounts.",
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}

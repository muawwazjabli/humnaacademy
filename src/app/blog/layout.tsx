import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quran Learning Blog & Guides",
  description: "Read articles and practical guides on Noorani Qaida, Tajweed, Quran memorization tips, and Islamic parenting.",
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Our Online Quran Academy",
  description: "Learn about Humna Academy's vision, qualified Quran teachers, and personalized 1-on-1 teaching philosophy.",
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}

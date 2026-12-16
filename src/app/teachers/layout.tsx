import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Our Quran Teachers",
  description: "Meet our qualified male and female online Quran, Tajweed, and Hifz teachers.",
};

export default function TeachersLayout({ children }: { children: React.ReactNode }) {
  return children;
}

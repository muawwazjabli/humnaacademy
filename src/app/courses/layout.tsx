import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Online Quran & Islamic Courses",
  description: "Explore structured 1-on-1 Noorani Qaida, Nazra, Tajweed, Hifz, Tafseer, Arabic, and Islamic Studies courses.",
};

export default function CoursesLayout({ children }: { children: React.ReactNode }) {
  return children;
}

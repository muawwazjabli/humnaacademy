import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Academy Gallery",
  description: "Explore classroom boards, certificates, and student learning highlights.",
};

export default function GalleryLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Reach our academic coordinator via WhatsApp, inquiry form, or email for trial classes and enrollment support.",
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}

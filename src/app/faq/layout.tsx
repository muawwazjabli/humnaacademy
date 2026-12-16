import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers on free trials, scheduling across international timezones, female teachers, fees, and makeup classes.",
};

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return children;
}

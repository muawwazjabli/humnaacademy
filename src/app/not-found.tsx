import Link from "next/link";
import { Calendar, Home, BookOpen, Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-white dark:bg-[#0b231b] rounded-3xl border border-brand-border/80 dark:border-emerald-800 p-8 sm:p-10 text-center space-y-6 shadow-xl">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold flex items-center justify-center mx-auto font-serif text-2xl font-bold border border-emerald-200 dark:border-emerald-800">
          404
        </div>
        <div className="space-y-2">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            Page Not Found
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
            Assalamu Alaikum! The page you requested could not be found. Explore our Quran courses, portal login, or book a complimentary 30-minute trial session below.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/book-trial"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs shadow-md"
          >
            <Calendar className="w-4 h-4 text-brand-gold" />
            Book Free Trial
          </Link>
          <Link
            href="/courses"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 font-bold text-xs hover:bg-gray-50 dark:hover:bg-emerald-950/40"
          >
            <BookOpen className="w-4 h-4 text-brand-emerald" />
            Browse Courses
          </Link>
        </div>
        <div className="pt-4 border-t border-gray-100 dark:border-emerald-900 flex items-center justify-center gap-6 text-xs font-semibold text-brand-emerald dark:text-brand-gold">
          <Link href="/" className="inline-flex items-center gap-1 hover:underline">
            <Home className="w-3.5 h-3.5" /> Home
          </Link>
          <Link href="/portal" className="inline-flex items-center gap-1 hover:underline">
            <Compass className="w-3.5 h-3.5" /> Portal Hub
          </Link>
          <Link href="/contact" className="hover:underline">
            Contact Us
          </Link>
        </div>
      </div>
    </div>
  );
}

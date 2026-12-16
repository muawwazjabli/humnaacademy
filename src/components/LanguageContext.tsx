"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { Language } from "@/types";

const ARABIC_UI_MAP: Record<string, string> = {
  "Home": "الرئيسية",
  "Courses": "الدورات",
  "All Courses": "جميع الدورات",
  "Popular Courses": "الدورات الشائعة",
  "Teachers": "المعلمون",
  "Our Teachers": "معلمونا",
  "Pricing": "الرسوم",
  "Pricing & Packages": "الرسوم والباقات",
  "More": "المزيد",
  "About Us": "من نحن",
  "About Humna Academy": "عن أكاديمية حُمنى",
  "Blog & Articles": "المدونة والمقالات",
  "Blog & Islamic Guides": "المدونة والأدلة الإسلامية",
  "FAQ": "الأسئلة الشائعة",
  "Frequently Asked Questions": "الأسئلة الشائعة",
  "Contact Us": "اتصل بنا",
  "Contact": "تواصل معنا",
  "Portal": "البوابة",
  "Book Free Trial": "احجز تجربة مجانية",
  "Book Free Trial Class": "احجز حصة تجريبية مجانية",
  "Free Trial": "حصة تجريبية مجانية",
  "Gallery": "المعرض",
  "Safeguarding": "حماية الطفل",
  "Teach With Us": "انضم كمعلم",
  "Privacy Policy": "سياسة الخصوصية",
  "Terms & Conditions": "الشروط والأحكام",
  "Explore": "استكشف",
  "Learn More": "التفاصيل",
  "Follow Official Channels": "تابع القنوات الرسمية",
  "Student / Teacher Portal": "بوابة الطالب والمعلم",
  "Submit Request": "إرسال الطلب",
  "Online Quran Academy & Islamic Education": "أكاديمية لتعليم القرآن الكريم والتربية الإسلامية عبر الإنترنت",
};

interface LanguageContextType {
  language: Language;
  direction: "ltr" | "rtl";
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (en: string, ur: string, ar?: string) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  direction: "ltr",
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (en) => en,
});

export const LanguageProvider = ({ children }: { children: React.ReactNode }) => {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    const saved = localStorage.getItem("humna_lang") as Language | null;
    if (saved && (saved === "en" || saved === "ur" || saved === "ar")) {
      setLanguageState(saved);
      document.documentElement.lang = saved;
      document.documentElement.dir = saved === "ur" || saved === "ar" ? "rtl" : "ltr";
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("humna_lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" || lang === "ar" ? "rtl" : "ltr";
  };

  const toggleLanguage = () => {
    if (language === "en") setLanguage("ur");
    else if (language === "ur") setLanguage("ar");
    else setLanguage("en");
  };

  const direction: "ltr" | "rtl" = language === "ur" || language === "ar" ? "rtl" : "ltr";

  const t = (en: string, ur: string, ar?: string) => {
    if (language === "ur") return ur || en;
    if (language === "ar") return ar || ARABIC_UI_MAP[en] || en;
    return en;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        direction,
        setLanguage,
        toggleLanguage,
        t,
      }}
    >
      <div dir={direction} className={language === "ur" ? "font-urdu" : "font-sans"}>
        {children}
      </div>
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

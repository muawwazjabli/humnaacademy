"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { COURSES } from "@/data/courses";
import { TEACHER_PROFILES } from "@/data/teachers";
import { PRICING_PLANS } from "@/data/pricing";
import { BLOG_POSTS } from "@/data/blog";
import { FAQS } from "@/data/faqs";
import { DEFAULT_WEBSITE_CONTENT, DEFAULT_WEBSITE_SETTINGS } from "@/lib/default-content";
import { isPublishedPublic } from "@/lib/constants";
import type { PublicSiteBundle } from "@/lib/public-data";

const INITIAL_BUNDLE: PublicSiteBundle = {
  courses: COURSES.filter((c) => isPublishedPublic(c)),
  teachers: TEACHER_PROFILES.filter((t) => isPublishedPublic(t)),
  pricingPlans: PRICING_PLANS.filter((p) => isPublishedPublic(p)),
  blogs: BLOG_POSTS.filter((b) => isPublishedPublic(b)),
  faqs: FAQS.filter((f) => isPublishedPublic(f)),
  testimonials: [],
  gallery: [],
  websiteContent: DEFAULT_WEBSITE_CONTENT,
  settings: DEFAULT_WEBSITE_SETTINGS,
  liveCounts: {
    coursesCount: COURSES.length,
    studentsCount: 0,
    teachersCount: TEACHER_PROFILES.length,
  },
  isLiveFirebase: false,
};

const PublicDataContext = createContext<
  PublicSiteBundle & { loading: boolean; refresh: () => Promise<void> }
>({
  ...INITIAL_BUNDLE,
  loading: false,
  refresh: async () => {},
});

export const PublicDataProvider = ({
  children,
  initialBundle,
}: {
  children: React.ReactNode;
  initialBundle?: PublicSiteBundle;
}) => {
  const [bundle, setBundle] = useState<PublicSiteBundle>(initialBundle || INITIAL_BUNDLE);
  const [loading, setLoading] = useState(!initialBundle);

  useEffect(() => {
    if (initialBundle) {
      setBundle(initialBundle);
      setLoading(false);
    }
  }, [initialBundle]);

  const fetchLive = async () => {
    try {
      const res = await fetch("/api/public/data", { cache: "default" });
      if (res.ok) {
        const data: PublicSiteBundle = await res.json();
        setBundle(data);
      }
    } catch {
      // Keep server-rendered or graceful defaults on offline/error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Only fetch client-side when SSR initialBundle was omitted (prevents redundant read hits)
    if (!initialBundle) {
      fetchLive();
    }
  }, [initialBundle]);

  return (
    <PublicDataContext.Provider value={{ ...bundle, loading, refresh: fetchLive }}>
      {children}
    </PublicDataContext.Provider>
  );
};

export const usePublicData = () => useContext(PublicDataContext);

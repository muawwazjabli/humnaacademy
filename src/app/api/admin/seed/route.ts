import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getAuthenticatedAdmin, logAdminActivity } from "@/lib/auth-server";
import { getDocument, listCollection, setDocument } from "@/lib/firebase-rest";
import { COURSES } from "@/data/courses";
import { PRICING_PLANS } from "@/data/pricing";
import { BLOG_POSTS } from "@/data/blog";
import { FAQS } from "@/data/faqs";
import { TEACHER_PROFILES } from "@/data/teachers";
import { DEFAULT_WEBSITE_CONTENT, DEFAULT_WEBSITE_SETTINGS } from "@/lib/default-content";
import { seedOrResetDemoDataset } from "@/lib/demo-seed";

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // In production, full catalog sync requires super_admin; regular admins can only reset demo state
  const { searchParams } = new URL(req.url);
  const demoOnly = searchParams.get("demoOnly") === "1";

  if (process.env.NODE_ENV === "production" && !demoOnly && auth.admin.role !== "super_admin") {
    return NextResponse.json(
      { error: "Production content seeding requires Super Admin privileges." },
      { status: 403 }
    );
  }

  if (auth.admin.role !== "super_admin" && auth.admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const token = auth.authToken;
  const now = new Date().toISOString();
  const seeded: Record<string, number> = {
    courses: 0,
    pricingPlans: 0,
    blogs: 0,
    faqs: 0,
    teachers: 0,
    demoAccounts: 0,
    demoReports: 0,
    demoFees: 0,
    websiteContent: 0,
    settings: 0,
  };

  try {
    if (!demoOnly) {
      // 1. Seed Courses if missing
      const existingCourses = await listCollection("courses", token, 100);
      const existingCourseIds = new Set(existingCourses.docs.map((d) => d.id));
      for (let i = 0; i < COURSES.length; i++) {
        const c = COURSES[i];
        if (!existingCourseIds.has(c.id)) {
          await setDocument(
            "courses",
            {
              ...c,
              status: "published",
              displayOrder: i + 1,
              createdAt: now,
              updatedAt: now,
            },
            c.id,
            token
          );
          seeded.courses++;
        }
      }

      // 2. Seed Pricing Plans if missing
      const existingPlans = await listCollection("pricingPlans", token, 50);
      const existingPlanIds = new Set(existingPlans.docs.map((d) => d.id));
      for (let i = 0; i < PRICING_PLANS.length; i++) {
        const p = PRICING_PLANS[i];
        if (!existingPlanIds.has(p.id)) {
          await setDocument(
            "pricingPlans",
            {
              ...p,
              status: "published",
              displayOrder: i + 1,
              createdAt: now,
              updatedAt: now,
            },
            p.id,
            token
          );
          seeded.pricingPlans++;
        }
      }

      // 3. Seed Blogs with SEO metaTitle & metaDescription
      const existingBlogs = await listCollection("blogs", token, 100);
      const existingBlogIds = new Set(existingBlogs.docs.map((d) => d.id));
      for (const b of BLOG_POSTS) {
        if (!existingBlogIds.has(b.slug)) {
          await setDocument(
            "blogs",
            {
              ...b,
              id: b.slug,
              metaTitle: b.metaTitle || `${b.title} | ${DEFAULT_WEBSITE_SETTINGS.academyName}`,
              metaDescription: b.metaDescription || b.excerpt,
              status: b.status === "published" ? "published" : "draft",
              createdAt: now,
              updatedAt: now,
            },
            b.slug,
            token
          );
          seeded.blogs++;
        }
      }

      // 4. Seed FAQs if missing
      const existingFaqs = await listCollection("faqs", token, 100);
      const existingFaqIds = new Set(existingFaqs.docs.map((d) => d.id));
      for (let i = 0; i < FAQS.length; i++) {
        const f = FAQS[i];
        if (!existingFaqIds.has(f.id)) {
          await setDocument(
            "faqs",
            {
              ...f,
              status: "published",
              displayOrder: i + 1,
              createdAt: now,
              updatedAt: now,
            },
            f.id,
            token
          );
          seeded.faqs++;
        }
      }

      // 5. Seed Sample Placeholder Teachers (stay as Drafts until edited & published)
      const existingTeachers = await listCollection("teachers", token, 50);
      if (existingTeachers.docs.length === 0) {
        for (let i = 0; i < TEACHER_PROFILES.length; i++) {
          const tp = TEACHER_PROFILES[i];
          await setDocument(
            "teachers",
            {
              ...tp,
              isSample: true,
              status: "draft",
              photoConsent: false,
              displayOrder: i + 2,
              createdAt: now,
              updatedAt: now,
            },
            tp.id,
            token
          );
          seeded.teachers++;
        }
      }

      // 7. Seed Website Content singleton
      const contentDoc = await getDocument("websiteContent", "main", token);
      if (!contentDoc.doc) {
        await setDocument(
          "websiteContent",
          { ...DEFAULT_WEBSITE_CONTENT, id: "main", updatedAt: now },
          "main",
          token
        );
        seeded.websiteContent++;
      }

      // 8. Seed Settings singleton
      const settingsDoc = await getDocument("settings", "general", token);
      if (!settingsDoc.doc) {
        await setDocument(
          "settings",
          { ...DEFAULT_WEBSITE_SETTINGS, id: "general", updatedAt: now },
          "general",
          token
        );
        seeded.settings++;
      }
    }

    // 6. Seed/Reset Isolated Demo Dataset (teacher-demo + student-demo + reports + fees + exams + messages)
    const demoSeeded = await seedOrResetDemoDataset(token, demoOnly);
    seeded.demoAccounts = demoSeeded.demoAccounts;
    seeded.demoReports = demoSeeded.demoReports;
    seeded.demoFees = demoSeeded.demoFees;

    await logAdminActivity(
      token,
      auth.admin,
      "Initialized Default & Demo Content",
      "System",
      `Synced default & demo content into Firestore: ${JSON.stringify(seeded)}.`
    );

    try {
      revalidateTag("public-site-bundle");
    } catch {}

    return NextResponse.json({ success: true, seeded });
  } catch (err: any) {
    console.error("Seed error:", err);
    return NextResponse.json({ error: err?.message || "Failed to initialize data" }, { status: 500 });
  }
}

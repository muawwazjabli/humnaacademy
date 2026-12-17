import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  AdminModule,
  getAuthenticatedAdmin,
  hasModulePermission,
  logAdminActivity,
  createAdminNotification,
} from "@/lib/auth-server";
import {
  deleteDocument,
  getDocument,
  listCollection,
  listCollectionPage,
  queryCollectionByField,
  setDocument,
  updateDocument,
} from "@/lib/firebase-rest";
import { adminDeleteAuthUser } from "@/lib/firebase-admin-sdk";
import { stripSecrets, splitTeacherRecord } from "@/lib/portal-auth";
import { syncPublicCounters } from "@/lib/public-data";
import { verifySameOrigin } from "@/lib/csrf";

export const dynamic = "force-dynamic";

interface ModuleConfig {
  collection: string;
  permission: AdminModule;
  label: string;
  revalidatePaths?: string[];
  allowEditorDelete?: boolean;
  singletonOrSlugId?: boolean;
  hasPublishStatus?: boolean;
  allowedFields?: Set<string>;
}

// Sensitive Auth / Security fields that must NEVER be accepted directly via generic CMS CRUD (B6)
const FORBIDDEN_CLIENT_FIELDS = new Set([
  "authUid",
  "authEmail",
  "hasPortalAccount",
  "mustChangePassword",
  "tempPasswordExpiresAt",
  "passwordUpdatedAt",
  "portalPassword",
  "sessionVersion",
  "isDemo",
  "createdBy",
]);

const STUDENT_ALLOWED_FIELDS = new Set([
  "fullName", "parentName", "email", "whatsappNumber", "country", "timeZone",
  "age", "gender", "selectedCourse", "assignedTeacherId", "assignedTeacherName",
  "weekdays", "startTime", "durationMinutes", "classTime", "classDays",
  "classDuration", "meetingLink", "portalUsername", "qaidaLesson", "nazraJuz",
  "hifzCompletedJuz", "attendanceStreak", "earnedBadges", "certificates",
  "referralCode", "referralRewardStatus", "monthlyFee", "feeCurrency",
  "feeDueDay", "siblingDiscountPct", "discountAmount", "familyId",
  "makeupBalance", "enrollmentDate", "status", "adminNotes", "trialReferenceId",
]);

const TEACHER_ALLOWED_FIELDS = new Set([
  "name", "englishName", "urduName", "gender", "title", "photoUrl",
  "photoConsent", "introMediaUrl", "bio", "qualifications", "experienceYears",
  "specialization", "languages", "availability", "availabilitySlots", "timezone",
  "assignedCourses", "isPlaceholder", "isSample", "status", "published",
  "displayOrder", "avgParentRating", "parentRatingsCount", "conversionRatePct",
  "portalUsername", "phone", "email", "perClassRate", "salaryCurrency",
]);

const MODULE_MAP: Record<string, ModuleConfig> = {
  courses: {
    collection: "courses",
    permission: "courses",
    label: "Courses",
    revalidatePaths: ["/", "/courses"],
    singletonOrSlugId: true,
    hasPublishStatus: true,
  },
  students: {
    collection: "students",
    permission: "students",
    label: "Students",
    allowedFields: STUDENT_ALLOWED_FIELDS,
  },
  teachers: {
    collection: "teachers",
    permission: "teachers",
    label: "Teachers",
    revalidatePaths: ["/", "/teachers"],
    hasPublishStatus: true,
    allowedFields: TEACHER_ALLOWED_FIELDS,
  },
  "trial-requests": {
    collection: "trial_requests",
    permission: "trialRequests",
    label: "Trial Requests",
  },
  pricing: {
    collection: "pricingPlans",
    permission: "pricing",
    label: "Pricing Plans",
    revalidatePaths: ["/", "/pricing"],
    singletonOrSlugId: true,
    hasPublishStatus: true,
  },
  blogs: {
    collection: "blogs",
    permission: "blogs",
    label: "Blog Posts",
    revalidatePaths: ["/", "/blog"],
    allowEditorDelete: false,
    singletonOrSlugId: true,
    hasPublishStatus: true,
  },
  testimonials: {
    collection: "testimonials",
    permission: "testimonials",
    label: "Testimonials",
    revalidatePaths: ["/"],
    hasPublishStatus: true,
  },
  faqs: {
    collection: "faqs",
    permission: "faqs",
    label: "FAQs",
    revalidatePaths: ["/", "/faq"],
    hasPublishStatus: true,
  },
  gallery: {
    collection: "gallery",
    permission: "gallery",
    label: "Gallery",
    revalidatePaths: ["/", "/gallery"],
    hasPublishStatus: true,
  },
  messages: {
    collection: "contactMessages",
    permission: "messages",
    label: "Contact Messages",
  },
  "website-content": {
    collection: "websiteContent",
    permission: "websiteContent",
    label: "Website Content",
    revalidatePaths: ["/", "/about", "/contact", "/pricing", "/safeguarding", "/terms", "/privacy-policy"],
    singletonOrSlugId: true,
  },
  settings: {
    collection: "settings",
    permission: "settings",
    label: "Website Settings",
    revalidatePaths: ["/", "/about", "/contact", "/pricing", "/courses", "/safeguarding", "/terms", "/privacy-policy"],
    singletonOrSlugId: true,
  },
  notifications: {
    collection: "notifications",
    permission: "notifications",
    label: "Notifications",
  },
  "activity-logs": {
    collection: "activityLogs",
    permission: "activityLogs",
    label: "Activity Logs",
  },
  fees: {
    collection: "feeRecords",
    permission: "students",
    label: "Fee Ledger",
  },
  exams: {
    collection: "exams",
    permission: "students",
    label: "Student Exams",
  },
  makeups: {
    collection: "makeups",
    permission: "students",
    label: "Makeup Classes",
  },
  "parent-reports": {
    collection: "parentReports",
    permission: "students",
    label: "Monthly Parent Reports",
  },
  reminders: {
    collection: "reminders",
    permission: "students",
    label: "Reminders Log",
  },
  "teacher-attendance": {
    collection: "teacherAttendance",
    permission: "teachers",
    label: "Teacher Attendance",
  },
  "teacher-salaries": {
    collection: "teacherSalaries",
    permission: "settings",
    label: "Teacher Salaries",
  },
};

function sanitizeModuleInput(cfg: ModuleConfig, raw: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw || {})) {
    if (FORBIDDEN_CLIENT_FIELDS.has(k) || k === "id") continue;
    if (cfg.allowedFields && !cfg.allowedFields.has(k)) continue;
    clean[k] = v;
  }
  if (typeof clean.portalUsername === "string") {
    clean.portalUsername = clean.portalUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  }
  if (typeof clean.email === "string") {
    clean.email = clean.email.trim().toLowerCase();
  }
  return clean;
}

function revalidatePublic(paths?: string[]) {
  try {
    revalidateTag("public-site-bundle");
    if (paths) {
      for (const p of paths) {
        revalidatePath(p);
      }
    }
  } catch {
    // ignore revalidation errors in edge cases
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: { module: string } }
) {
  const cfg = MODULE_MAP[params.module];
  if (!cfg) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }

  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasModulePermission(auth.admin, cfg.permission)) {
    return NextResponse.json({ error: "Forbidden: Insufficient permissions" }, { status: 403 });
  }

  const idParam = req.nextUrl.searchParams.get("id");
  if (idParam) {
    const single = await getDocument(cfg.collection, idParam, auth.authToken);
    if (single.error) {
      return NextResponse.json({ error: single.error }, { status: 500 });
    }
    if (!single.doc) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    if (params.module === "teachers") {
      const priv = await getDocument("teacherPrivate", idParam, auth.authToken);
      const merged = stripSecrets({ ...single.doc.data, ...(priv.doc?.data || {}), id: single.doc.id });
      return NextResponse.json({ item: merged });
    }
    const safeItem =
      params.module === "students"
        ? stripSecrets(single.doc.data)
        : single.doc.data;
    return NextResponse.json({ item: safeItem });
  }

  const pageToken = req.nextUrl.searchParams.get("pageToken") || undefined;
  const pageSize = Math.min(500, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 400)));

  const res = pageToken
    ? await listCollectionPage(cfg.collection, auth.authToken, pageSize, pageToken)
    : await listCollectionPage(cfg.collection, auth.authToken, pageSize);
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: 500 });
  }

  const privMap = new Map<string, any>();
  if (params.module === "teachers") {
    const privList = await listCollection("teacherPrivate", auth.authToken, 200);
    for (const p of privList.docs) {
      privMap.set(p.id, p.data);
    }
  }

  const items = res.docs.map((d) => {
    if (params.module === "teachers") {
      return stripSecrets({ ...d.data, ...(privMap.get(d.id) || {}), id: d.id });
    }
    return params.module === "students" ? stripSecrets({ ...d.data, id: d.id }) : { ...d.data, id: d.id };
  });
  items.sort((a: any, b: any) => {
    if (typeof a.displayOrder === "number" && typeof b.displayOrder === "number") {
      return a.displayOrder - b.displayOrder;
    }
    const dateA = new Date(a.createdAt || a.timestamp || 0).getTime();
    const dateB = new Date(b.createdAt || b.timestamp || 0).getTime();
    return dateB - dateA;
  });

  return NextResponse.json({ items, nextPageToken: res.nextPageToken });
}

export async function POST(
  req: NextRequest,
  { params }: { params: { module: string } }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const cfg = MODULE_MAP[params.module];
  if (!cfg) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }

  if (params.module === "activity-logs") {
    return NextResponse.json({ error: "Activity logs are append-only by the system." }, { status: 403 });
  }

  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasModulePermission(auth.admin, cfg.permission)) {
    return NextResponse.json({ error: "Forbidden: Insufficient permissions" }, { status: 403 });
  }

  try {
    const rawBody = await req.json();
    const cleanInput = sanitizeModuleInput(cfg, rawBody);
    const now = new Date().toISOString();

    if (params.module === "teachers") {
      const { publicData, privateData } = splitTeacherRecord(cleanInput);
      const docId = `teacher-${crypto.randomBytes(5).toString("hex")}`;
      const isPub = (publicData.status || "published") === "published";
      const pubPayload = {
        ...publicData,
        status: isPub ? "published" : "draft",
        published: isPub,
        isDemo: false,
        id: docId,
        createdBy: auth.admin.email,
        updatedBy: auth.admin.email,
        createdAt: now,
        updatedAt: now,
      };
      const result = await setDocument("teachers", pubPayload, docId, auth.authToken);
      if (!result.success) {
        return NextResponse.json({ error: result.error || "Failed to save teacher" }, { status: 500 });
      }
      if (Object.keys(privateData).length > 0) {
        await setDocument(
          "teacherPrivate",
          { ...privateData, teacherId: docId, isDemo: false, updatedAt: now },
          docId,
          auth.authToken
        );
      }
      await Promise.allSettled([
        logAdminActivity(
          auth.authToken,
          auth.admin,
          "Created Teacher",
          cfg.label,
          `${auth.admin.name} created teacher profile (${docId}) with split private doc.`,
          docId
        ),
        syncPublicCounters(auth.authToken),
      ]);
      revalidatePublic(cfg.revalidatePaths);
      return NextResponse.json({
        success: true,
        id: docId,
        item: { ...pubPayload, ...privateData },
      });
    }

    // Server-generate IDs cleanly for non-singleton collections (B6)
    let docId: string | undefined;
    if (cfg.singletonOrSlugId) {
      const candidate = typeof rawBody.id === "string" && rawBody.id.trim()
        ? rawBody.id.trim()
        : typeof rawBody.slug === "string" && rawBody.slug.trim()
        ? rawBody.slug.trim()
        : undefined;
      if (params.module === "settings" && candidate && !["general", "templateChecklist", "systemHealth", "counters", "demoState"].includes(candidate)) {
        return NextResponse.json({ error: "Invalid settings document ID." }, { status: 400 });
      }
      docId = candidate || `${params.module}-${crypto.randomBytes(4).toString("hex")}`;
    } else {
      docId = `${params.module}-${crypto.randomBytes(5).toString("hex")}`;
    }

    const publishSync = cfg.hasPublishStatus
      ? {
          status: cleanInput.status === "draft" ? "draft" : "published",
          published: cleanInput.status !== "draft",
        }
      : {};

    const payload = {
      ...cleanInput,
      ...publishSync,
      id: docId,
      ...(params.module === "students" ? { isDemo: false } : {}),
      createdBy: auth.admin.email,
      updatedBy: auth.admin.email,
      createdAt: rawBody.createdAt && cfg.singletonOrSlugId ? rawBody.createdAt : now,
      updatedAt: now,
    };

    const result = await setDocument(cfg.collection, payload, docId, auth.authToken);
    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to save record" }, { status: 500 });
    }

    await logAdminActivity(
      auth.authToken,
      auth.admin,
      `Created ${cfg.label.slice(0, -1)}`,
      cfg.label,
      `${auth.admin.name} created/updated record in ${cfg.label} (${result.id}).`,
      result.id
    );

    if (params.module === "students") {
      await Promise.allSettled([
        createAdminNotification(
          "student",
          "New Student Enrolled",
          `${cleanInput.fullName || "A student"} was added by ${auth.admin.name}.`,
          "/admin/students",
          result.id,
          auth.authToken
        ),
        syncPublicCounters(auth.authToken),
      ]);
    } else if (params.module === "courses") {
      await syncPublicCounters(auth.authToken);
    }

    revalidatePublic(cfg.revalidatePaths);
    return NextResponse.json({ success: true, id: result.id, item: result.data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Invalid request payload" }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { module: string } }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const cfg = MODULE_MAP[params.module];
  if (!cfg) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }

  if (params.module === "activity-logs") {
    return NextResponse.json({ error: "Activity logs cannot be modified." }, { status: 403 });
  }

  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasModulePermission(auth.admin, cfg.permission)) {
    return NextResponse.json({ error: "Forbidden: Insufficient permissions" }, { status: 403 });
  }

  try {
    const rawBody = await req.json();

    // Special bulk action for notifications: markAllRead
    if (params.module === "notifications" && rawBody?.action === "markAllRead") {
      const list = await listCollection("notifications", auth.authToken, 200);
      for (const doc of list.docs) {
        if (!doc.data.read) {
          await updateDocument("notifications", doc.id, { read: true }, auth.authToken);
        }
      }
      return NextResponse.json({ success: true });
    }

    const id = typeof rawBody?.id === "string" ? rawBody.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "Record ID is required for update." }, { status: 400 });
    }

    const updates = sanitizeModuleInput(cfg, rawBody);
    // Never overwrite a provisioned portalUsername with blank string during PATCH (I1)
    if ((params.module === "students" || params.module === "teachers") && updates.portalUsername === "") {
      delete updates.portalUsername;
    }

    if (params.module === "teachers") {
      const { publicData, privateData } = splitTeacherRecord({ ...updates, id });
      const now = new Date().toISOString();
      if (Object.keys(publicData).length > 1) {
        const pubSync =
          publicData.status !== undefined
            ? { published: publicData.status === "published" }
            : publicData.published !== undefined
            ? { status: publicData.published ? "published" : "draft" }
            : {};
        await updateDocument(
          "teachers",
          id,
          { ...publicData, ...pubSync, updatedBy: auth.admin.email, updatedAt: now },
          auth.authToken
        );
      }
      if (Object.keys(privateData).length > 1) {
        const existingPriv = await getDocument("teacherPrivate", id, auth.authToken);
        await setDocument(
          "teacherPrivate",
          { ...(existingPriv.doc?.data || {}), ...privateData, teacherId: id, updatedAt: now },
          id,
          auth.authToken
        );
      }
      await Promise.allSettled([
        logAdminActivity(
          auth.authToken,
          auth.admin,
          `Updated ${cfg.label}`,
          cfg.label,
          `${auth.admin.name} updated teacher ${id} (public/private split preserved).`,
          id
        ),
        syncPublicCounters(auth.authToken),
      ]);
      revalidatePublic(cfg.revalidatePaths);
      return NextResponse.json({ success: true, item: { ...publicData, ...privateData, id } });
    }

    const publishSync =
      cfg.hasPublishStatus && updates.status !== undefined
        ? { published: updates.status === "published" }
        : cfg.hasPublishStatus && updates.published !== undefined
        ? { status: updates.published ? "published" : "draft" }
        : {};

    const payload = {
      ...updates,
      ...publishSync,
      updatedBy: auth.admin.email,
      updatedAt: new Date().toISOString(),
    };

    const result = await updateDocument(cfg.collection, id, payload, auth.authToken);
    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to update record" }, { status: 500 });
    }

    if (params.module !== "notifications") {
      await logAdminActivity(
        auth.authToken,
        auth.admin,
        `Updated ${cfg.label}`,
        cfg.label,
        `${auth.admin.name} updated record ${id} in ${cfg.label}.`,
        id
      );
    }

    if (params.module === "students" || params.module === "courses") {
      await syncPublicCounters(auth.authToken);
    }

    revalidatePublic(cfg.revalidatePaths);
    return NextResponse.json({ success: true, item: result.data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Invalid request payload" }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { module: string } }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const cfg = MODULE_MAP[params.module];
  if (!cfg) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }

  if (params.module === "activity-logs") {
    return NextResponse.json({ error: "Activity logs cannot be deleted." }, { status: 403 });
  }

  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasModulePermission(auth.admin, cfg.permission)) {
    return NextResponse.json({ error: "Forbidden: Insufficient permissions" }, { status: 403 });
  }

  if (auth.admin.role === "editor" && cfg.allowEditorDelete === false) {
    return NextResponse.json(
      { error: "Editors do not have permission to delete records in this module." },
      { status: 403 }
    );
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Record ID is required for deletion." }, { status: 400 });
  }

  // Capture Firebase Auth UID before deleting student or teacher so orphaned Auth users are also deleted
  let orphanAuthUidToDelete = "";
  if (params.module === "students") {
    const existingStudent = await getDocument<{ authUid?: string }>("students", id, auth.authToken);
    orphanAuthUidToDelete = (existingStudent.doc?.data?.authUid || "").trim();
  } else if (params.module === "teachers") {
    const existingPriv = await getDocument<{ authUid?: string }>("teacherPrivate", id, auth.authToken);
    orphanAuthUidToDelete = (existingPriv.doc?.data?.authUid || "").trim();
  }

  const result = await deleteDocument(cfg.collection, id, auth.authToken);
  if (!result.success) {
    return NextResponse.json({ error: result.error || "Failed to delete record" }, { status: 500 });
  }
  if (params.module === "teachers") {
    await deleteDocument("teacherPrivate", id, auth.authToken);
  }
  let cascadeSummary = "";
  if (params.module === "students") {
    const deleteByField = async (col: string, field: string, value: string): Promise<string[]> => {
      const qRes = await queryCollectionByField<Record<string, any>>(col, field, value, auth.authToken, 500);
      if (qRes.docs.length === 0) return [];
      await Promise.all(qRes.docs.map((d) => deleteDocument(col, d.id, auth.authToken).catch(() => {})));
      return qRes.docs.map((d) => d.id);
    };

    const [deletedLeaveIds, deletedMakeupIds, deletedReportIds, deletedExamIds, deletedParentReportIds, deletedFeeIds, deletedMsgIds, deletedReminderIds] =
      await Promise.all([
        deleteByField("leaveRequests", "studentId", id),
        deleteByField("makeups", "studentId", id),
        deleteByField("dailyReports", "studentId", id),
        deleteByField("exams", "studentId", id),
        deleteByField("parentReports", "studentId", id),
        deleteByField("feeRecords", "studentId", id),
        deleteByField("portalMessages", "studentId", id),
        deleteByField("reminders", "targetId", id),
      ]);

    const notifTargets = [id, ...deletedLeaveIds];
    let deletedNotifCount = 0;
    if (notifTargets.length > 0) {
      const notifGroups = await Promise.all(
        notifTargets.map((targetRef) => deleteByField("notifications", "recordId", targetRef))
      );
      deletedNotifCount = notifGroups.reduce((acc, arr) => acc + arr.length, 0);
    }

    const totalCascaded =
      deletedLeaveIds.length +
      deletedMakeupIds.length +
      deletedReportIds.length +
      deletedExamIds.length +
      deletedParentReportIds.length +
      deletedFeeIds.length +
      deletedMsgIds.length +
      deletedReminderIds.length +
      deletedNotifCount;
    if (totalCascaded > 0) {
      cascadeSummary = ` (cascaded ${deletedLeaveIds.length} leaveRequests, ${deletedMakeupIds.length} makeups, ${deletedReportIds.length} dailyReports, ${deletedExamIds.length} exams, ${deletedParentReportIds.length} parentReports, ${deletedFeeIds.length} feeRecords, ${deletedMsgIds.length} portalMessages, ${deletedReminderIds.length} reminders, ${deletedNotifCount} notifications)`;
    }
  }
  if (orphanAuthUidToDelete) {
    if (params.module === "students") {
      // Only delete Firebase Auth user if no sibling students still share this parent authUid
      const remainingSiblings = await queryCollectionByField<{ id?: string }>(
        "students",
        "authUid",
        orphanAuthUidToDelete,
        auth.authToken,
        10
      );
      if (remainingSiblings.docs.length === 0) {
        await adminDeleteAuthUser(orphanAuthUidToDelete).catch(() => {});
      }
    } else {
      await adminDeleteAuthUser(orphanAuthUidToDelete).catch(() => {});
    }
  }

  await logAdminActivity(
    auth.authToken,
    auth.admin,
    `Deleted ${cfg.label}`,
    cfg.label,
    `${auth.admin.name} deleted record ${id} from ${cfg.label}.${cascadeSummary}`,
    id
  );

  if (params.module === "students" || params.module === "courses" || params.module === "teachers") {
    await syncPublicCounters(auth.authToken);
  }

  revalidatePublic(cfg.revalidatePaths);
  return NextResponse.json({ success: true });
}

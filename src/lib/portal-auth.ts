import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "./firebase-admin-sdk";
import { getDocument, listCollection, queryCollectionByField } from "./firebase-rest";
import { StudentRecord, TeacherPrivateRecord, TeacherProfile } from "@/types";

export const STUDENT_COOKIE_NAME = "humna_student_session";
export const TEACHER_COOKIE_NAME = "humna_teacher_session";

export interface PortalSessionPayload {
  type: "student" | "teacher";
  id: string;
  name: string;
  username: string;
  issuedAt: number;
  sessionVersion?: number;
  isAdminPreview?: boolean;
  isDemoSession?: boolean;
}

const MAX_PORTAL_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_DEMO_SESSION_MS = 6 * 60 * 60 * 1000;

export function stripSecrets<T extends Record<string, any>>(record: T): T {
  const copy = { ...record };
  if ("portalPassword" in copy) {
    delete copy.portalPassword;
  }
  return copy;
}

const TEACHER_PRIVATE_KEYS = new Set([
  "portalPassword",
  "portalUsername",
  "authUid",
  "authEmail",
  "hasPortalAccount",
  "mustChangePassword",
  "tempPasswordExpiresAt",
  "passwordUpdatedAt",
  "phone",
  "email",
  "perClassRate",
  "salaryCurrency",
]);

export function splitTeacherRecord(raw: Record<string, any>): {
  publicData: TeacherProfile;
  privateData: Partial<TeacherPrivateRecord>;
} {
  const publicData: Record<string, any> = {};
  const privateData: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw || {})) {
    if (k === "portalPassword" || k === "active") continue; // never store portalPassword or legacy active flag
    if (TEACHER_PRIVATE_KEYS.has(k)) {
      privateData[k] = v;
    } else {
      publicData[k] = v;
    }
  }
  if (raw.id) privateData.teacherId = raw.id;
  if (typeof raw.photoConsent === "boolean") privateData.photoConsent = raw.photoConsent;
  if (typeof raw.isDemo === "boolean") privateData.isDemo = raw.isDemo;
  return {
    publicData: publicData as TeacherProfile,
    privateData: privateData as Partial<TeacherPrivateRecord>,
  };
}

export function sanitizePublicTeacher(teacher: TeacherProfile): TeacherProfile {
  const { publicData } = splitTeacherRecord(teacher as any);
  // Show photo publicly ONLY if photoConsent is explicitly true (or placeholder/sample SVG)
  if (!publicData.photoConsent) {
    delete publicData.photoUrl;
  }
  return publicData;
}

function getPortalKey(): Buffer {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error("ADMIN_SESSION_SECRET is missing or too short (fails closed).");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptPortalSession(payload: PortalSessionPayload): string {
  const key = getPortalKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptPortalSession(token: string): PortalSessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const key = getPortalKey();
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const encrypted = Buffer.from(dataB64, "base64url");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString("utf8")) as PortalSessionPayload;
    if (!parsed || typeof parsed.issuedAt !== "number") return null;
    const maxAge = parsed.isDemoSession ? MAX_DEMO_SESSION_MS : MAX_PORTAL_SESSION_MS;
    if (Date.now() - parsed.issuedAt > maxAge) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getAuthenticatedStudent(activeChildId?: string | null): Promise<{
  session: PortalSessionPayload;
  student: StudentRecord;
  siblings: StudentRecord[];
  teacher?: TeacherProfile | null;
  isAdminPreview: boolean;
  isDemoSession: boolean;
} | null> {
  const cookieStore = cookies();
  const raw = cookieStore.get(STUDENT_COOKIE_NAME)?.value;
  if (!raw) return null;

  const session = decryptPortalSession(raw);
  if (!session || session.type !== "student") return null;

  const token = await getAdminAccessToken();
  const res = await getDocument<StudentRecord>("students", session.id, token || undefined);
  if (!res.doc) return null;

  const primaryStudent = stripSecrets(res.doc.data);
  const isDemoSession = Boolean(session.isDemoSession || primaryStudent.isDemo);

  // Strict demo isolation: demo cookie can only ever bind to a demo student
  if (session.isDemoSession && !primaryStudent.isDemo) return null;
  if (primaryStudent.status === "Inactive" && !session.isAdminPreview) return null;
  // Session revocation check (bumped on password reset/change)
  if (!session.isAdminPreview && !isDemoSession) {
    const expectedVersion = Number(primaryStudent.sessionVersion || 1);
    const tokenVersion = Number(session.sessionVersion || 1);
    if (tokenVersion !== expectedVersion) return null;
  }

  // Resolve siblings linked under the same Firebase Auth UID or familyId (excluding demo mixing)
  let siblings: StudentRecord[] = [primaryStudent];
  if (!isDemoSession && (primaryStudent.authUid || primaryStudent.familyId)) {
    const [byUid, byFamily] = await Promise.all([
      primaryStudent.authUid
        ? queryCollectionByField<StudentRecord>("students", "authUid", primaryStudent.authUid, token || undefined, 20)
        : Promise.resolve({ docs: [] }),
      primaryStudent.familyId
        ? queryCollectionByField<StudentRecord>("students", "familyId", primaryStudent.familyId, token || undefined, 20)
        : Promise.resolve({ docs: [] }),
    ]);
    const dedup = new Map<string, StudentRecord>();
    for (const d of [...byUid.docs, ...byFamily.docs]) {
      const s = stripSecrets({ ...d.data, id: d.id });
      if (!s.isDemo) dedup.set(s.id, s);
    }
    if (dedup.size > 0) {
      dedup.set(primaryStudent.id, primaryStudent);
      siblings = Array.from(dedup.values());
    }
  }

  const chosenStudent =
    (activeChildId ? siblings.find((s) => s.id === activeChildId) : null) || primaryStudent;

  let teacher: TeacherProfile | null = null;
  if (chosenStudent.assignedTeacherId) {
    const tRes = await getDocument<TeacherProfile>(
      "teachers",
      chosenStudent.assignedTeacherId,
      token || undefined
    );
    if (tRes.doc) teacher = sanitizePublicTeacher(tRes.doc.data);
  }

  return {
    session,
    student: chosenStudent,
    siblings,
    teacher,
    isAdminPreview: Boolean(session.isAdminPreview),
    isDemoSession,
  };
}

export async function getAuthenticatedTeacher(): Promise<{
  session: PortalSessionPayload;
  teacher: TeacherProfile;
  students: StudentRecord[];
  isAdminPreview: boolean;
  isDemoSession: boolean;
} | null> {
  const cookieStore = cookies();
  const raw = cookieStore.get(TEACHER_COOKIE_NAME)?.value;
  if (!raw) return null;

  const session = decryptPortalSession(raw);
  if (!session || session.type !== "teacher") return null;

  const token = await getAdminAccessToken();
  const [tRes, privRes] = await Promise.all([
    getDocument<TeacherProfile>("teachers", session.id, token || undefined),
    getDocument<TeacherPrivateRecord>("teacherPrivate", session.id, token || undefined),
  ]);
  if (!tRes.doc) return null;

  const mergedTeacher: TeacherProfile = stripSecrets({
    ...tRes.doc.data,
    ...(privRes.doc?.data || {}),
    id: tRes.doc.id,
  });

  const isDemoSession = Boolean(session.isDemoSession || mergedTeacher.isDemo);
  if (session.isDemoSession && !mergedTeacher.isDemo) return null;
  if (mergedTeacher.status === "draft" && !session.isAdminPreview && !mergedTeacher.isDemo) return null;
  if (!session.isAdminPreview && !isDemoSession) {
    const expectedVersion = Number(mergedTeacher.sessionVersion || 1);
    const tokenVersion = Number(session.sessionVersion || 1);
    if (tokenVersion !== expectedVersion) return null;
  }

  let students: StudentRecord[] = [];
  if (isDemoSession) {
    const demoStudents = await queryCollectionByField<StudentRecord>("students", "isDemo", true, token || undefined, 20);
    students = demoStudents.docs
      .map((d) => stripSecrets({ ...d.data, id: d.id }))
      .filter((s) => s.assignedTeacherId === mergedTeacher.id || (s.assignedTeacherName && s.assignedTeacherName.toLowerCase() === mergedTeacher.name.toLowerCase()));
  } else {
    const byTeacherId = await queryCollectionByField<StudentRecord>(
      "students",
      "assignedTeacherId",
      mergedTeacher.id,
      token || undefined,
      200
    );
    students = byTeacherId.docs
      .map((d) => stripSecrets({ ...d.data, id: d.id }))
      .filter((s) => !s.isDemo);
    // Fallback if students only matched by assignedTeacherName or index returned 0
    if (students.length === 0 && !byTeacherId.error) {
      const sRes = await listCollection<StudentRecord>("students", token || undefined, 300);
      students = sRes.docs
        .map((d) => stripSecrets({ ...d.data, id: d.id }))
        .filter((s) => {
          if (s.isDemo) return false;
          return (
            s.assignedTeacherId === mergedTeacher.id ||
            (s.assignedTeacherName &&
              s.assignedTeacherName.toLowerCase() === mergedTeacher.name.toLowerCase())
          );
        });
    }
  }

  return {
    session,
    teacher: mergedTeacher,
    students,
    isAdminPreview: Boolean(session.isAdminPreview),
    isDemoSession,
  };
}

/**
 * Verifies that a student portal user only reads/acts on themselves or an explicitly
 * linked sibling under the same parent login. Returns `{ allowed: true, studentId }`
 * or `{ allowed: false }` so cross-student queries fail closed with 403.
 */
export function resolveScopedStudentId(
  studentAuth: { student: StudentRecord; siblings: StudentRecord[] },
  requestedStudentId?: string | null
): { allowed: true; studentId: string } | { allowed: false } {
  if (!requestedStudentId) {
    return { allowed: true, studentId: studentAuth.student.id };
  }
  const match = studentAuth.siblings.find((s) => s.id === requestedStudentId);
  if (!match) {
    return { allowed: false };
  }
  return { allowed: true, studentId: match.id };
}

export function isRecordDemo(rec: { isDemo?: boolean; id?: string; studentId?: string; teacherId?: string }): boolean {
  return Boolean(
    rec.isDemo ||
      rec.id === "student-demo" ||
      rec.id === "teacher-demo" ||
      rec.studentId === "student-demo" ||
      rec.teacherId === "teacher-demo"
  );
}

/**
 * Determines which portal role is acting on shared endpoints so a stale cookie
 * (e.g. an old Demo Teacher session cookie) never blocks or overrides a genuine Student action.
 */
export function resolvePortalActingRole(
  req: NextRequest,
  body?: Record<string, any> | null,
  flags?: { hasAdmin?: boolean; hasTeacher?: boolean; hasStudent?: boolean }
): "admin" | "teacher" | "student" | null {
  const explicit = String(
    body?.requesterRole || body?.senderRole || req.nextUrl.searchParams.get("role") || ""
  )
    .trim()
    .toLowerCase();
  if (explicit === "student" || explicit === "parent") return flags?.hasStudent === false ? null : "student";
  if (explicit === "teacher") return flags?.hasTeacher === false ? null : "teacher";
  if (explicit === "admin") return flags?.hasAdmin === false ? null : "admin";

  const ref = (req.headers.get("referer") || "").toLowerCase();
  if (ref.includes("/portal/student") && flags?.hasStudent) return "student";
  if (ref.includes("/portal/teacher") && flags?.hasTeacher) return "teacher";
  if (ref.includes("/admin") && flags?.hasAdmin) return "admin";

  if (flags?.hasAdmin) return "admin";
  if (flags?.hasStudent) return "student";
  if (flags?.hasTeacher) return "teacher";
  return null;
}

/**
 * Enforces forced first-login password change server-side across portal APIs.
 */
export function enforceMustChangePassword(opts: {
  actingRole: "admin" | "teacher" | "student" | null;
  studentAuth?: Awaited<ReturnType<typeof getAuthenticatedStudent>>;
  teacherAuth?: Awaited<ReturnType<typeof getAuthenticatedTeacher>>;
}): NextResponse | null {
  if (opts.actingRole === "student" && opts.studentAuth) {
    if (
      !opts.studentAuth.isDemoSession &&
      !opts.studentAuth.isAdminPreview &&
      opts.studentAuth.student.mustChangePassword === true
    ) {
      return NextResponse.json(
        {
          error: "Password change required before accessing portal features.",
          mustChangePassword: true,
        },
        { status: 403 }
      );
    }
  }
  if (opts.actingRole === "teacher" && opts.teacherAuth) {
    if (
      !opts.teacherAuth.isDemoSession &&
      !opts.teacherAuth.isAdminPreview &&
      opts.teacherAuth.teacher.mustChangePassword === true
    ) {
      return NextResponse.json(
        {
          error: "Password change required before accessing portal features.",
          mustChangePassword: true,
        },
        { status: 403 }
      );
    }
  }
  return null;
}

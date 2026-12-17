import { NextRequest, NextResponse } from "next/server";
import {
  getAuthenticatedAdmin,
  hasModulePermission,
  logAdminActivity,
} from "@/lib/auth-server";
import {
  adminCreateOrGetPortalAuthUser,
  adminUpdateAuthPassword,
  generateStrongTempPassword,
} from "@/lib/firebase-admin-sdk";
import { getDocument, listCollectionPage, queryCollectionByField, setDocument, updateDocument } from "@/lib/firebase-rest";
import { StudentRecord, TeacherPrivateRecord, TeacherProfile, WebsiteSettingsData } from "@/types";
import { ACADEMY_CONFIG, resolveSiteUrl } from "@/lib/constants";
import { verifySameOrigin } from "@/lib/csrf";

export const dynamic = "force-dynamic";

/**
 * WhatsApp One-Time Temporary Password Flow (Admin-initiated ONLY).
 * - Creates/updates Firebase Auth user with a CSPRNG 12-char one-time temporary password.
 * - Supports linking/unlinking sibling students under a shared parent Firebase Auth UID/email.
 * - Bumps `sessionVersion` on reset so any previous portal cookie is immediately invalidated.
 * - NEVER stores any password in Firestore; returns temp password ONCE to admin for WhatsApp.
 */
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const {
      role,
      recordId,
      portalUsername,
      portalEmail,
      action = "reset", // "admit" | "reset"
      linkSiblingStudentId = "",
    } = await req.json();

    if (!role || !["student", "teacher"].includes(role) || !recordId) {
      return NextResponse.json(
        { error: "Role (student|teacher) and recordId are required." },
        { status: 400 }
      );
    }

    const perm = role === "student" ? "students" : "teachers";
    if (!hasModulePermission(auth.admin, perm)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const tempPassword = generateStrongTempPassword(12);

    const settingsDoc = await getDocument<WebsiteSettingsData>(
      "settings",
      "general",
      auth.authToken
    );
    const academyName = settingsDoc.doc?.data?.academyName || ACADEMY_CONFIG.name;
    const siteUrl = resolveSiteUrl(settingsDoc.doc?.data?.siteUrl, req.nextUrl.origin);

    if (role === "student") {
      const docRes = await getDocument<StudentRecord>("students", recordId, auth.authToken);
      if (!docRes.doc) {
        return NextResponse.json({ error: "Student record not found." }, { status: 404 });
      }
      const record = docRes.doc.data;
      if (record.isDemo) {
        return NextResponse.json(
          { error: "Demo student credentials are managed via demo reset only." },
          { status: 400 }
        );
      }

      // Sibling linking: check explicit link OR matching familyId/parent email on existing enrolled student
      let sharedParentUid = record.authUid || "";
      let sharedAuthEmail = record.authEmail || "";
      let sharedUsername = record.portalUsername || "";
      let linkedParentAccount = false;

      if (linkSiblingStudentId) {
        const sibRes = await getDocument<StudentRecord>("students", linkSiblingStudentId, auth.authToken);
        if (sibRes.doc?.data?.authUid && sibRes.doc?.data?.authEmail) {
          sharedParentUid = sibRes.doc.data.authUid;
          sharedAuthEmail = sibRes.doc.data.authEmail;
          sharedUsername = sibRes.doc.data.portalUsername || sharedUsername;
          linkedParentAccount = true;
        }
      } else if (!sharedParentUid && (record.familyId || record.email)) {
        const pg = await listCollectionPage<StudentRecord>("students", auth.authToken, 400);
        const siblingMatch = pg.docs
          .map((d) => d.data)
          .find(
            (s) =>
              s.id !== recordId &&
              !s.isDemo &&
              s.authUid &&
              ((record.familyId && s.familyId && s.familyId === record.familyId) ||
                (record.email && s.email && s.email.toLowerCase() === record.email.toLowerCase()))
          );
        if (siblingMatch) {
          sharedParentUid = siblingMatch.authUid || "";
          sharedAuthEmail = siblingMatch.authEmail || "";
          sharedUsername = siblingMatch.portalUsername || sharedUsername;
          linkedParentAccount = true;
        }
      }

      const displayName = record.parentName || record.fullName || "Parent / Student";
      let cleanUsername =
        (portalUsername || sharedUsername || record.fullName || "student")
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, "") || `student${recordId.slice(0, 6)}`;

      // Guarantee username uniqueness across unrelated student docs so student login resolves the right record (I1)
      if (!linkedParentAccount) {
        const collisionCheck = await queryCollectionByField<StudentRecord>(
          "students",
          "portalUsername",
          cleanUsername,
          auth.authToken,
          10
        );
        const unrelatedOwner = collisionCheck.docs.some(
          (d) => d.id !== recordId && !d.data.isDemo && (!sharedParentUid || d.data.authUid !== sharedParentUid)
        );
        if (unrelatedOwner) {
          cleanUsername = `${cleanUsername}-${recordId.replace(/[^a-z0-9]/gi, "").slice(-4).toLowerCase()}`;
        }
      }

      const resolvedEmail = (
        portalEmail ||
        sharedAuthEmail ||
        record.email ||
        `${cleanUsername}@portal.humnaacademy.local`
      )
        .trim()
        .toLowerCase();

      if (linkedParentAccount && sharedParentUid) {
        await updateDocument(
          "students",
          recordId,
          {
            portalUsername: cleanUsername,
            authUid: sharedParentUid,
            authEmail: resolvedEmail,
            hasPortalAccount: true,
            mustChangePassword: false,
            updatedBy: auth.admin.email,
            updatedAt: now,
          },
          auth.authToken
        );

        await logAdminActivity(
          auth.authToken,
          auth.admin,
          "Linked Sibling to Existing Parent Account",
          "Students",
          `${auth.admin.name} linked sibling ${record.fullName} under existing parent portal login (${cleanUsername}).`,
          recordId
        );

        return NextResponse.json({
          success: true,
          linkedParentAccount: true,
          portalUsername: cleanUsername,
          authEmail: resolvedEmail,
          hasPortalAccount: true,
          tempPassword: null,
          expiresAt: null,
          whatsappUrl: null,
          message: `${record.fullName} was linked under the existing Parent Portal login (${cleanUsername}). Siblings share the same parent password.`,
        });
      }

      const provisioned = await adminCreateOrGetPortalAuthUser({
        email: resolvedEmail,
        displayName,
        role: "student",
        recordId,
        explicitInitialPassword: tempPassword,
      });
      if (!provisioned.success || !provisioned.uid) {
        return NextResponse.json(
          { error: provisioned.error || "Failed to provision Firebase Auth account." },
          { status: 500 }
        );
      }

      if (!provisioned.createdNew) {
        const pwRes = await adminUpdateAuthPassword(provisioned.uid, tempPassword);
        if (!pwRes.success) {
          return NextResponse.json(
            { error: pwRes.error || "Failed to apply temporary password." },
            { status: 500 }
          );
        }
      }

      const nextVersion = Number(record.sessionVersion || 1) + 1;
      const saveStudentRes = await updateDocument(
        "students",
        recordId,
        {
          portalUsername: cleanUsername,
          authUid: provisioned.uid,
          authEmail: resolvedEmail,
          hasPortalAccount: true,
          mustChangePassword: true,
          tempPasswordExpiresAt: expiresAt,
          sessionVersion: nextVersion,
          updatedBy: auth.admin.email,
          updatedAt: now,
        },
        auth.authToken
      );
      if (!saveStudentRes.success) {
        return NextResponse.json(
          { error: saveStudentRes.error || "Failed to persist temporary password state to Firestore." },
          { status: 500 }
        );
      }

      await logAdminActivity(
        auth.authToken,
        auth.admin,
        action === "admit" ? "Admission Account Created (Temp Password)" : "Student Password Reset (Temp Password)",
        "Students",
        `${auth.admin.name} issued a 24h one-time temporary password for ${record.fullName} (username: ${cleanUsername}).`,
        recordId
      );

      const waDigits = String(record.whatsappNumber || "").replace(/\D/g, "");
      const waText = `Assalamu Alaikum ${record.parentName || record.fullName}, welcome to ${academyName}!\n\nPortal Link: ${siteUrl}/portal/student\nUsername: ${cleanUsername}\nTemporary Password (valid 24 hours, 1-time use): ${tempPassword}\n\nYou will be asked to set your own permanent password immediately upon logging in.`;
      const whatsappUrl = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waText)}` : null;

      return NextResponse.json({
        success: true,
        linkedParentAccount: false,
        portalUsername: cleanUsername,
        authEmail: resolvedEmail,
        hasPortalAccount: true,
        mustChangePassword: true,
        sessionVersion: nextVersion,
        tempPassword,
        expiresAt,
        whatsappUrl,
        message: "One-time temporary password generated (expires on first use or 24 hours). Send to parent on WhatsApp.",
      });
    } else {
      const [tRes, privRes] = await Promise.all([
        getDocument<TeacherProfile>("teachers", recordId, auth.authToken),
        getDocument<TeacherPrivateRecord>("teacherPrivate", recordId, auth.authToken),
      ]);
      if (!tRes.doc) {
        return NextResponse.json({ error: "Teacher record not found." }, { status: 404 });
      }
      const record = { ...tRes.doc.data, ...(privRes.doc?.data || {}) } as TeacherProfile;
      if (record.isDemo) {
        return NextResponse.json(
          { error: "Demo teacher credentials are managed via demo reset only." },
          { status: 400 }
        );
      }

      const displayName = record.name || "Teacher";
      let cleanUsername =
        (portalUsername || record.portalUsername || displayName)
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, "") || `teacher${recordId.slice(0, 6)}`;

      const teacherCollision = await queryCollectionByField<TeacherPrivateRecord>(
        "teacherPrivate",
        "portalUsername",
        cleanUsername,
        auth.authToken,
        10
      );
      if (teacherCollision.docs.some((d) => d.id !== recordId && !d.data.isDemo)) {
        cleanUsername = `${cleanUsername}-${recordId.replace(/[^a-z0-9]/gi, "").slice(-4).toLowerCase()}`;
      }

      const resolvedEmail = (
        portalEmail ||
        record.authEmail ||
        record.email ||
        `teacher.${cleanUsername}@portal.humnaacademy.local`
      )
        .trim()
        .toLowerCase();

      const provisioned = await adminCreateOrGetPortalAuthUser({
        email: resolvedEmail,
        displayName,
        role: "teacher",
        recordId,
        explicitInitialPassword: tempPassword,
      });
      if (!provisioned.success || !provisioned.uid) {
        return NextResponse.json(
          { error: provisioned.error || "Failed to provision Firebase Auth account." },
          { status: 500 }
        );
      }

      if (!provisioned.createdNew) {
        const pwRes = await adminUpdateAuthPassword(provisioned.uid, tempPassword);
        if (!pwRes.success) {
          return NextResponse.json(
            { error: pwRes.error || "Failed to set temporary password." },
            { status: 500 }
          );
        }
      }

      const privateDoc: TeacherPrivateRecord = {
        ...(privRes.doc?.data || {}),
        teacherId: recordId,
        portalUsername: cleanUsername,
        authUid: provisioned.uid,
        authEmail: resolvedEmail,
        hasPortalAccount: true,
        mustChangePassword: true,
        tempPasswordExpiresAt: expiresAt,
        sessionVersion: Number(privRes.doc?.data?.sessionVersion || 1) + 1,
        phone: record.phone || privRes.doc?.data?.phone || "",
        email: portalEmail || record.email || privRes.doc?.data?.email || "",
        updatedAt: now,
      };
      const savePrivRes = await setDocument("teacherPrivate", privateDoc as any, recordId, auth.authToken);
      if (!savePrivRes.success) {
        return NextResponse.json(
          { error: savePrivRes.error || "Failed to save teacher credentials state to Firestore." },
          { status: 500 }
        );
      }

      await logAdminActivity(
        auth.authToken,
        auth.admin,
        "Teacher Password Reset (Temp Password)",
        "Teachers",
        `${auth.admin.name} issued a 24h one-time temporary password for teacher ${displayName} (${cleanUsername}).`,
        recordId
      );

      const waDigits = String(privateDoc.phone || "").replace(/\D/g, "");
      const waText = `Assalamu Alaikum ${displayName}, your ${academyName} Teacher Portal login is ready:\n\nPortal Link: ${siteUrl}/portal/teacher\nUsername: ${cleanUsername}\nTemporary Password (valid 24 hours, 1-time use): ${tempPassword}\n\nPlease change it immediately upon login.`;
      const whatsappUrl = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waText)}` : null;

      return NextResponse.json({
        success: true,
        linkedParentAccount: false,
        portalUsername: cleanUsername,
        authEmail: resolvedEmail,
        hasPortalAccount: true,
        mustChangePassword: true,
        sessionVersion: privateDoc.sessionVersion,
        tempPassword,
        expiresAt,
        whatsappUrl,
        message: "One-time temporary password generated (expires on first use or 24 hours). Send to teacher on WhatsApp.",
      });
    }
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to provision temporary password." },
      { status: 500 }
    );
  }
}

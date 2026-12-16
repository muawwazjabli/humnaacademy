import { adminCreateOrGetPortalAuthUser } from "@/lib/firebase-admin-sdk";
import { getDocument, setDocument } from "@/lib/firebase-rest";

export async function seedOrResetDemoDataset(token?: string, forceReset = true): Promise<{
  demoAccounts: number;
  demoReports: number;
  demoFees: number;
}> {
  const now = new Date().toISOString();
  const currentMonthIso = now.slice(0, 7);
  const seeded = { demoAccounts: 0, demoReports: 0, demoFees: 0 };

  if (!forceReset) {
    const existingTeacher = await getDocument("teachers", "teacher-demo", token);
    const existingStudent = await getDocument("students", "student-demo", token);
    if (existingTeacher.doc && existingStudent.doc) {
      return seeded;
    }
  }

  const tAuthEmail = "demo.teacher@portal.humnaacademy.local";
  const tAuth = await adminCreateOrGetPortalAuthUser({
    email: tAuthEmail,
    displayName: "Demo Teacher",
    role: "teacher",
    recordId: "teacher-demo",
  });

  // Public teacher profile (stripped of private contact/auth/payroll fields)
  await setDocument(
    "teachers",
    {
      id: "teacher-demo",
      name: "Demo Teacher (Sample)",
      englishName: "Demo Teacher (Sample)",
      urduName: "ڈیمو استاد (نمونہ)",
      gender: "Male",
      title: "Sample Tajweed & Quran Teacher",
      bio: "Sample teacher account created to demonstrate the Teacher Portal, daily Sabaq entries, attendance marking, and public profile display. Replace with your verified teacher.",
      qualifications: [
        "Sample Sanad in Hafs 'an Asim (Demo Profile)",
        "5+ Years Online Teaching Experience (Sample)",
      ],
      experienceYears: "5 Years (Sample)",
      specialization: ["Noorani Qaida", "Nazra Quran", "Tajweed Rules"],
      languages: ["English", "Urdu", "Arabic"],
      availability: "Mon, Wed, Fri • 04:00 PM - 08:00 PM PKT",
      availabilitySlots: [
        { day: "Mon", startTime: "16:00", endTime: "20:00" },
        { day: "Wed", startTime: "16:00", endTime: "20:00" },
        { day: "Fri", startTime: "16:00", endTime: "20:00" },
      ],
      timezone: "Asia/Karachi",
      photoConsent: true,
      avgParentRating: 4.9,
      isPlaceholder: true,
      isSample: true,
      isDemo: true,
      status: "published",
      published: true,
      displayOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    "teacher-demo",
    token
  );

  // Admin & Portal private teacher linkage (protected in teacherPrivate collection)
  await setDocument(
    "teacherPrivate",
    {
      teacherId: "teacher-demo",
      portalUsername: "demo.teacher",
      authUid: tAuth.uid || "",
      authEmail: tAuthEmail,
      hasPortalAccount: Boolean(tAuth.uid),
      mustChangePassword: false,
      email: tAuthEmail,
      phone: "+92 301 7291844",
      perClassRate: 600,
      salaryCurrency: "PKR",
      photoConsent: true,
      isDemo: true,
      updatedAt: now,
    },
    "teacher-demo",
    token
  );
  seeded.demoAccounts++;

  const sAuthEmail = "demo.student@portal.humnaacademy.local";
  const sAuth = await adminCreateOrGetPortalAuthUser({
    email: sAuthEmail,
    displayName: "Demo Student",
    role: "student",
    recordId: "student-demo",
  });

  await setDocument(
    "students",
    {
      id: "student-demo",
      fullName: "Demo Student (Sample)",
      parentName: "Sample Parent",
      email: sAuthEmail,
      whatsappNumber: "+44 7700 900077",
      country: "United Kingdom",
      timeZone: "Europe/London",
      age: "9",
      gender: "Male",
      selectedCourse: "Quran Reading Course (Nazra)",
      assignedTeacherId: "teacher-demo",
      assignedTeacherName: "Demo Teacher (Sample)",
      weekdays: ["Mon", "Wed", "Fri"],
      startTime: "17:00",
      durationMinutes: 30,
      classTime: "05:00 PM",
      classDays: "Mon, Wed, Fri",
      classDuration: "30 mins",
      feeDueDay: 5,
      siblingDiscountPct: 0,
      discountAmount: 0,
      makeupBalance: 1,
      meetingLink: "https://meet.google.com/sample-class-room",
      portalUsername: "demo.student",
      authUid: sAuth.uid || "",
      authEmail: sAuthEmail,
      hasPortalAccount: Boolean(sAuth.uid),
      mustChangePassword: false,
      qaidaLesson: 20,
      nazraJuz: 2,
      hifzCompletedJuz: [30, 29],
      attendanceStreak: 14,
      earnedBadges: ["30th Juz Complete", "29th Juz Complete", "14-Day Streak", "Zero Tajweed Slips"],
      referralCode: "DEMO-FAMILY10",
      isDemo: true,
      monthlyFee: "50",
      feeCurrency: "USD",
      enrollmentDate: now.slice(0, 10),
      status: "Active",
      adminNotes: "Sample enrolled student created for isolated read-only demo showcase.",
      createdAt: now,
      updatedAt: now,
    },
    "student-demo",
    token
  );
  seeded.demoAccounts++;

  const sampleReports = [
    {
      id: "report-demo-1",
      studentId: "student-demo",
      studentName: "Demo Student (Sample)",
      teacherId: "teacher-demo",
      teacherName: "Demo Teacher (Sample)",
      date: new Date(Date.now() - 86400000 * 4).toISOString().slice(0, 10),
      attendance: "Present",
      sabaq: "Surah Al-Fatiha Ayah 1-7 (Makharij Review)",
      sabqi: "Noorani Qaida Lesson 20",
      manzil: "Last 5 Surahs of Juz Amma",
      tajweedMistakes: 1,
      rating: 5,
      homeworkTask: "Revise Qalqalah letters 5 minutes before Maghrib.",
      homeworkDoneByParent: true,
      teacherNotes: "MashaAllah very attentive today. Practiced Qalqalah clearly.",
      isDemo: true,
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    },
    {
      id: "report-demo-2",
      studentId: "student-demo",
      studentName: "Demo Student (Sample)",
      teacherId: "teacher-demo",
      teacherName: "Demo Teacher (Sample)",
      date: new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 10),
      attendance: "Present",
      sabaq: "Surah Al-Baqarah Ayah 1-5",
      sabqi: "Surah Al-Fatiha",
      manzil: "Surah An-Nas to Surah Al-Fil",
      tajweedMistakes: 0,
      rating: 5,
      homeworkTask: "Read Surah Al-Baqarah Ayah 1-5 aloud twice with 4-count Madd.",
      homeworkDoneByParent: false,
      teacherNotes: "Zero major Tajweed slips. Keep practicing Madd-e-Muttasil 4 counts.",
      isDemo: true,
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  ];
  for (const r of sampleReports) {
    await setDocument("dailyReports", r, r.id, token);
    seeded.demoReports++;
  }

  await setDocument(
    "feeRecords",
    {
      id: "fee-demo-1",
      studentId: "student-demo",
      studentName: "Demo Student (Sample)",
      month: currentMonthIso,
      amount: "50",
      grossAmount: 50,
      netAmount: 50,
      currency: "USD",
      dueDate: `${currentMonthIso}-05`,
      dueDay: 5,
      status: "due",
      notes: "Sample monthly tuition invoice — Demo Plan (3 classes/week)",
      isDemo: true,
      createdAt: now,
    },
    "fee-demo-1",
    token
  );
  seeded.demoFees++;

  await setDocument(
    "exams",
    {
      id: "exam-demo-1",
      studentId: "student-demo",
      studentName: "Demo Student (Sample)",
      teacherId: "teacher-demo",
      teacherName: "Demo Teacher (Sample)",
      type: "Nazra test",
      date: now.slice(0, 10),
      score: "94/100",
      maxScore: 100,
      numericScore: 94,
      examinerNotes: "Clear Makharij on throat letters and steady fluency.",
      result: "Pass",
      isDemo: true,
      createdAt: now,
    },
    "exam-demo-1",
    token
  );

  await setDocument(
    "makeups",
    {
      id: "mk-demo-1",
      studentId: "student-demo",
      studentName: "Demo Student (Sample)",
      teacherId: "teacher-demo",
      teacherName: "Demo Teacher (Sample)",
      originalDate: new Date(Date.now() - 86400000 * 6).toISOString().slice(0, 10),
      cancelledBy: "student",
      reason: "Family Eid travel notice (sample)",
      status: "credit_available",
      timezone: "Europe/London",
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    "mk-demo-1",
    token
  );

  await setDocument(
    "parentReports",
    {
      id: `prep-student-demo-${currentMonthIso}`,
      studentId: "student-demo",
      studentName: "Demo Student (Sample)",
      parentName: "Sample Parent",
      courseName: "Quran Reading Course (Nazra)",
      teacherId: "teacher-demo",
      teacherName: "Demo Teacher (Sample)",
      month: currentMonthIso,
      classesHeld: 12,
      classesAttended: 12,
      classesAbsent: 0,
      classesLeave: 0,
      attendanceRatePct: 100,
      sabaqSummary: "Surah Al-Fatiha & Surah Al-Baqarah Ayah 1-5 with Madd-e-Muttasil practice.",
      averageRating: 5,
      progressSnapshot: {
        qaidaLesson: 20,
        nazraJuz: 2,
        hifzCompletedJuz: [30, 29],
        attendanceStreak: 14,
        earnedBadges: ["30th Juz Complete", "29th Juz Complete", "14-Day Streak", "Zero Tajweed Slips"],
      },
      examSummaries: [
        {
          id: "exam-demo-1",
          date: now.slice(0, 10),
          type: "Nazra test",
          score: "94/100",
          result: "Pass",
          examinerNotes: "Clear Makharij on throat letters and steady fluency.",
        },
      ],
      feeStatus: "due",
      feeDetails: `USD 50 — DUE (${currentMonthIso}-05)`,
      teacherComment: "Excellent dedication this month. Encourage daily 15-minute Sabqi revision.",
      published: true,
      isDemo: true,
      generatedAt: now,
    },
    `prep-student-demo-${currentMonthIso}`,
    token
  );

  await setDocument(
    "portalMessages",
    {
      id: "pmsg-demo-1",
      studentId: "student-demo",
      studentName: "Demo Student (Sample)",
      teacherId: "teacher-demo",
      teacherName: "Demo Teacher (Sample)",
      senderRole: "teacher",
      senderName: "Demo Teacher (Sample)",
      message: "Assalamu Alaikum Sample Parent! Today we finished Surah Al-Baqarah Ayah 1-5 with excellent Makharij. Please remind Demo Student to practice the 4-count Madd before our next lesson.",
      isDemo: true,
      createdAt: now,
    },
    "pmsg-demo-1",
    token
  );

  // Also ensure a visible Sample Female Teacher card is available for Female Teachers filter
  await setDocument(
    "teachers",
    {
      id: "teacher-female-sample",
      name: "Ustazah Maryam (Sample)",
      englishName: "Ustazah Maryam (Sample)",
      urduName: "استاذہ مریم (نمونہ)",
      gender: "Female",
      title: "Sample Female Quran & Qaida Instructress",
      bio: "Sample female instructor profile demonstrating sister & children classes. Replace with your verified female teacher in Admin > Teachers.",
      qualifications: [
        "Sample Alimah & Tajweed Ijazah (Demo Profile)",
        "4+ Years Children & Sisters Online Teaching (Sample)",
      ],
      experienceYears: "4 Years (Sample)",
      specialization: ["Noorani Qaida", "Nazra for Children", "Tajweed for Sisters"],
      languages: ["English", "Urdu"],
      availability: "Mon, Tue, Thu • 03:00 PM - 08:00 PM PKT",
      availabilitySlots: [
        { day: "Mon", startTime: "15:00", endTime: "20:00" },
        { day: "Tue", startTime: "15:00", endTime: "20:00" },
        { day: "Thu", startTime: "15:00", endTime: "20:00" },
      ],
      timezone: "Asia/Karachi",
      photoConsent: false,
      isPlaceholder: true,
      isSample: true,
      isDemo: false,
      status: "published",
      published: true,
      displayOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
    "teacher-female-sample",
    token
  );

  await setDocument(
    "settings",
    { id: "demoState", lastResetAt: now },
    "demoState",
    token
  );

  return seeded;
}

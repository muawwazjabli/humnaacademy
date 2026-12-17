"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Users,
  Clock,
  Calendar,
  Video,
  MessageCircle,
  LogOut,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Phone,
  Globe,
  Sparkles,
  Star,
  Check,
  X,
  FileText,
  Key,
  Lock,
} from "lucide-react";
import { DailyClassReport, ExamType, LeaveRequestRecord, PortalMessageRecord, StudentRecord, TeacherAvailabilitySlot, TeacherProfile } from "@/types";
import { DigitalQuranReader } from "@/components/DigitalQuranReader";
import { COMMON_TIMEZONES, EXAM_TYPES, buildWhatsAppLink } from "@/lib/constants";
import { WEEKDAY_KEYS, extractStudentSchedule, format24hTo12h, getHalfHourTimeOptions } from "@/lib/schedule-utils";
import {
  PortalForgotPasswordPanel,
  PortalChangePasswordModal,
} from "@/components/PortalPasswordTools";
import { usePublicData } from "@/components/PublicDataContext";

const TEACHER_TIME_SLOTS = getHalfHourTimeOptions();

export default function TeacherPortalPage() {
  const { settings } = usePublicData();
  const academyName = (settings?.academyName || "our academy").trim();
  const [loading, setLoading] = useState(true);
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestRecord[]>([]);
  const [portalMessages, setPortalMessages] = useState<PortalMessageRecord[]>([]);
  const [isAdminPreview, setIsAdminPreview] = useState(false);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [msgModalStudent, setMsgModalStudent] = useState<StudentRecord | null>(null);
  const [msgText, setMsgText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  // Password Reset & Change
  const [forgotMode, setForgotMode] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [demoLoginLoading, setDemoLoginLoading] = useState(false);

  // Reader toggle
  const [showReader, setShowReader] = useState(false);

  // Daily Report Modal
  const [reportModalStudent, setReportModalStudent] = useState<StudentRecord | null>(null);

  // Exam Entry Modal
  const [examModalStudent, setExamModalStudent] = useState<StudentRecord | null>(null);
  const [examForm, setExamForm] = useState({
    type: "Qaida test" as ExamType,
    date: new Date().toISOString().slice(0, 10),
    score: "90/100",
    result: "Pass" as "Pass" | "Needs work",
    examinerNotes: "",
  });
  const [savingExam, setSavingExam] = useState(false);

  // Teacher Availability Modal
  const [availModalOpen, setAvailModalOpen] = useState(false);
  const [availSlots, setAvailSlots] = useState<TeacherAvailabilitySlot[]>([]);
  const [availTimezone, setAvailTimezone] = useState("Asia/Karachi");
  const [savingAvail, setSavingAvail] = useState(false);

  // Teacher Leave / Cancel Class Modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelForm, setCancelForm] = useState({
    type: "cancel_class" as "cancel_class" | "leave",
    studentId: "",
    date: new Date().toISOString().slice(0, 10),
    reason: "",
  });
  const [savingCancel, setSavingCancel] = useState(false);
  const [reportForm, setReportForm] = useState<{
    date: string;
    attendance: "Present" | "Absent" | "Leave";
    sabaq: string;
    sabqi: string;
    manzil: string;
    tajweedFocus: string;
    nextLesson: string;
    tajweedMistakes: number;
    rating: number;
    homeworkTask: string;
    teacherNotes: string;
  }>({
    date: new Date().toISOString().slice(0, 10),
    attendance: "Present",
    sabaq: "",
    sabqi: "",
    manzil: "",
    tajweedFocus: "",
    nextLesson: "",
    tajweedMistakes: 0,
    rating: 5,
    homeworkTask: "",
    teacherNotes: "",
  });
  const [savingReport, setSavingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState("");

  // Login form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/portal/teacher/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setTeacher(data.teacher);
        setStudents(data.students || []);
        setIsAdminPreview(Boolean(data.isAdminPreview));
        setIsDemoSession(Boolean(data.isDemoSession || data.teacher?.isDemo));
        setAvailSlots(data.teacher?.availabilitySlots || []);
        setAvailTimezone(data.teacher?.timezone || "Asia/Karachi");

        // Load leave requests & safe parent messages
        const [lRes, mRes] = await Promise.all([
          fetch("/api/portal/leave-requests?role=teacher", { cache: "no-store" }),
          fetch("/api/portal/messages?role=teacher", { cache: "no-store" }),
        ]);
        if (lRes.ok) {
          const lData = await lRes.json();
          setLeaveRequests(lData.requests || []);
        }
        if (mRes.ok) {
          const mData = await mRes.json();
          setPortalMessages(mData.messages || []);
        }
      } else {
        setTeacher(null);
        setStudents([]);
      }
    } catch {
      setTeacher(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);

    try {
      const res = await fetch("/api/portal/teacher/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Login failed");
      }
      await checkAuth();
    } catch (err: any) {
      setLoginError(err.message || "Invalid teacher credentials.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/portal/teacher/logout", { method: "POST" });
      setTeacher(null);
      setStudents([]);
    } catch {
      // ignore
    }
  };

  const handleSaveDailyReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError("");
    if (isAdminPreview || isDemoSession) {
      setReportError("Demo is read-only — daily reports cannot be saved in demo mode.");
      return;
    }
    if (!reportModalStudent) return;
    setSavingReport(true);
    try {
      const res = await fetch("/api/portal/daily-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: reportModalStudent.id,
          ...reportForm,
        }),
      });
      if (!res.ok) throw new Error("Failed to save report");
      setReportSuccess(true);
      setTimeout(() => {
        setReportSuccess(false);
        setReportModalStudent(null);
        setReportForm({
          date: new Date().toISOString().slice(0, 10),
          attendance: "Present",
          sabaq: "",
          sabqi: "",
          manzil: "",
          tajweedFocus: "",
          nextLesson: "",
          tajweedMistakes: 0,
          rating: 5,
          homeworkTask: "",
          teacherNotes: "",
        });
      }, 1500);
    } catch (err) {
      alert("Error saving report. Please try again.");
    } finally {
      setSavingReport(false);
    }
  };

  const handleSendParentMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgModalStudent || !msgText.trim()) return;
    if (isDemoSession || isAdminPreview) {
      alert("Demo & preview sessions are read-only.");
      return;
    }
    setSendingMsg(true);
    try {
      const res = await fetch("/api/portal/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: msgModalStudent.id, message: msgText }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to send");
      if (json.message) {
        setPortalMessages((prev) => [...prev, json.message]);
        setMsgText("");
      }
    } catch (err: any) {
      alert(err?.message || "Could not send message.");
    } finally {
      setSendingMsg(false);
    }
  };

  const handleUpdateLeaveStatus = async (id: string, status: "approved" | "rejected") => {
    if (isAdminPreview) {
      alert("Read-only Admin Preview cannot update leave status.");
      return;
    }
    try {
      await fetch("/api/portal/leave-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, grantMakeup: status === "approved" }),
      });
      setLeaveRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
    } catch {
      alert("Failed to update status.");
    }
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminPreview) {
      alert("Read-only preview cannot record exam grades.");
      return;
    }
    if (!examModalStudent) return;
    setSavingExam(true);
    try {
      const res = await fetch("/api/portal/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: examModalStudent.id, ...examForm }),
      });
      if (!res.ok) throw new Error("Failed to save exam");
      setExamModalStudent(null);
      alert(`Assessment recorded for ${examModalStudent.fullName}.`);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingExam(false);
    }
  };

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminPreview) {
      alert("Read-only preview cannot update availability.");
      return;
    }
    setSavingAvail(true);
    try {
      const res = await fetch("/api/portal/teacher/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilitySlots: availSlots, timezone: availTimezone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save availability");
      setAvailModalOpen(false);
      await checkAuth();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingAvail(false);
    }
  };

  const handleSubmitCancelOrLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminPreview) {
      alert("Read-only preview cannot submit leave/cancellation requests.");
      return;
    }
    setSavingCancel(true);
    try {
      const res = await fetch("/api/portal/leave-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterRole: "teacher", ...cancelForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit");
      setLeaveRequests((prev) => [data.request, ...prev]);
      setCancelModalOpen(false);
      setCancelForm({ type: "cancel_class", studentId: "", date: new Date().toISOString().slice(0, 10), reason: "" });
      alert("Submitted! If a specific student class was cancelled, a makeup credit was automatically logged.");
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingCancel(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-amber-700" />
        <p className="text-xs text-gray-500">Loading teacher instructional portal...</p>
      </div>
    );
  }

  // Not logged in: Show Login Screen
  if (!teacher) {
    return (
      <div className="py-16 max-w-md mx-auto px-4 sm:px-6 animate-fadeIn">
        <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800/80 shadow-2xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-brand-gold flex items-center justify-center mx-auto">
              <BookOpen className="w-7 h-7" />
            </div>
            <h1 className="font-serif text-2xl font-bold text-gray-900 dark:text-white">
              Teacher Portal Login
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              اساتذہ اپنے تفویض کردہ طلباء اور کلاس شیڈول دیکھنے کے لیے لاگ اِن کریں۔
            </p>
          </div>

          {loginError && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          {forgotMode ? (
            <PortalForgotPasswordPanel
              role="teacher"
              onBack={() => {
                setForgotMode(false);
                setLoginError("");
              }}
            />
          ) : (
            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Teacher Username / Email / Name
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username or email"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-gray-700 dark:text-gray-300">
                    Portal Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setLoginError("");
                    }}
                    className="text-[11px] font-semibold text-amber-700 dark:text-brand-gold hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter teacher password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Logging In...</span>
                  </>
                ) : (
                  <span>Sign In to Teacher Portal</span>
                )}
              </button>

              <button
                type="button"
                disabled={demoLoginLoading}
                onClick={async () => {
                  setDemoLoginLoading(true);
                  setLoginError("");
                  try {
                    const res = await fetch("/api/portal/demo-login", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ role: "teacher" }),
                    });
                    const d = await res.json();
                    if (!res.ok) throw new Error(d.error || "Demo unavailable");
                    await checkAuth();
                  } catch (err: any) {
                    setLoginError(err?.message || "Could not launch demo.");
                  } finally {
                    setDemoLoginLoading(false);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-amber-100 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>{demoLoginLoading ? "Opening Demo..." : "Try Demo Teacher Account"}</span>
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-gray-100 dark:border-emerald-900/60 text-center space-y-2">
            <p className="text-[11px] text-gray-500">
              اگر پاسورڈ یاد نہیں یا نیا استاد رجسٹر کروانا ہو تو ایڈمن سے رابطہ کریں:
            </p>
            {(() => {
              const waCreds = buildWhatsAppLink(
                "general",
                { customMessage: `Assalam-o-Alaikum, I am a teacher at ${academyName} requesting my Portal credentials.` },
                settings
              );
              return waCreds ? (
                <a
                  href={waCreds}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-brand-gold font-bold text-[11px] hover:bg-amber-100"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Contact Academy Admin on WhatsApp</span>
                </a>
              ) : null;
            })()}
          </div>
        </div>
      </div>
    );
  }

  // Logged in: Display Teacher Profile & Assigned Students
  const mustForcePasswordChange = Boolean(teacher.mustChangePassword && !isAdminPreview && !isDemoSession);

  return (
    <div className="py-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 animate-fadeIn">
      {isDemoSession && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>DEMO MODE (Read-Only Showcase) — Sample Teacher Workspace. Real student data is never visible.</span>
          </div>
          <Link href="/portal" className="px-3 py-1 rounded-lg bg-amber-700 text-white font-bold hover:bg-amber-800 shrink-0">
            Portal Hub
          </Link>
        </div>
      )}

      {isAdminPreview && (
        <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-3 text-xs text-blue-900 dark:text-blue-200">
          <div className="flex items-center gap-2 font-bold">
            <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Admin Read-Only Preview Mode — Reports, approvals & password changes are disabled.</span>
          </div>
          <Link href="/admin/teachers" className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700">
            Back to Admin
          </Link>
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-900 via-amber-950 to-brand-deep rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          {teacher.photoUrl ? (
            <img
              src={teacher.photoUrl}
              alt={teacher.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-brand-gold/60 shadow-md"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 text-brand-gold font-bold flex items-center justify-center text-2xl border border-white/20">
              {teacher.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-brand-gold text-[11px] font-semibold">
              <ShieldCheck className="w-3 h-3" />
              <span>{teacher.isDemo ? "Demo Teacher Workspace (Sample)" : "Academy Teacher Portal"}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold">{teacher.name}</h1>
            <p className="text-xs sm:text-sm text-brand-cream/80">
              {teacher.title} • {students.length} Active Students Assigned
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isDemoSession && !isAdminPreview && (
            <button
              onClick={() => setChangePassOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold transition-all"
            >
              <Key className="w-3.5 h-3.5 text-brand-gold" />
              <span>Change Password</span>
            </button>
          )}

          <button
            onClick={() => setShowReader(!showReader)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-gold/20 hover:bg-brand-gold/30 border border-brand-gold/40 text-brand-gold text-xs font-bold transition-all shadow-sm"
          >
            <BookOpen className="w-4 h-4" />
            <span>{showReader ? "Hide Quran Reader" : "Open Quran / Qaida Reader"}</span>
          </button>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Reader Drawer if opened */}
      {showReader && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-gold" />
              <span>Interactive Classroom Reader (قاعدہ و قرآن ریڈر)</span>
            </h2>
            <button
              onClick={() => setShowReader(false)}
              className="text-xs font-bold text-gray-500 hover:text-gray-700"
            >
              Close Reader ✕
            </button>
          </div>
          <DigitalQuranReader />
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Today's Classes & Assigned Students List */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Classes Card */}
          {(() => {
            const todayKey = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
            const todays = students
              .filter((st) => st.status === "Active" && extractStudentSchedule(st).weekdays.includes(todayKey))
              .sort((a, b) => extractStudentSchedule(a).startTime.localeCompare(extractStudentSchedule(b).startTime));
            return (
              <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-900 to-emerald-950 text-white shadow-lg space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Today ({todayKey})
                    </span>
                    <h2 className="font-serif text-lg font-bold">
                      Today&apos;s Scheduled Classes ({todays.length})
                    </h2>
                  </div>
                  {!isDemoSession && !isAdminPreview ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAvailModalOpen(true)}
                        className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold"
                      >
                        Edit Availability
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelModalOpen(true)}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 text-emerald-950 hover:bg-amber-300 text-xs font-bold"
                      >
                        Leave / Cancel Class
                      </button>
                    </div>
                  ) : (
                    <span className="px-3 py-1 rounded-xl bg-white/15 text-amber-200 text-[11px] font-bold">
                      Demo View (Read-Only)
                    </span>
                  )}
                </div>
                {todays.length === 0 ? (
                  <p className="text-xs text-amber-100/80">No active student classes scheduled for {todayKey}.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {todays.map((st) => {
                      const sch = extractStudentSchedule(st);
                      return (
                        <div key={st.id} className="p-3 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold">{st.fullName}</p>
                            <p className="text-[11px] text-amber-200">{format24hTo12h(sch.startTime)} ({sch.durationMinutes}m)</p>
                          </div>
                          {!isDemoSession && !isAdminPreview ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReportError("");
                                setReportModalStudent(st);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-400 text-emerald-950 font-bold text-[11px]"
                            >
                              Mark Sabaq
                            </button>
                          ) : (
                            <span
                              title="Demo is read-only"
                              className="px-2.5 py-1 rounded-lg bg-white/15 text-amber-200 font-semibold text-[11px]"
                            >
                              Read-Only Demo
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-700 dark:text-brand-gold" />
                <h2 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                  My Assigned Students (میرے زیرِ تعلیم طلباء)
                </h2>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-brand-gold">
                {students.length} Total Students
              </span>
            </div>

            {students.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-[#081d16] flex items-center justify-center mx-auto text-gray-400">
                  <Users className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                  No students assigned to your schedule yet.
                </p>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  جیسے ہی ایڈمن پینل سے آپ کو طلباء تفویض کیے جائیں گے، ان کی تفصیلات اور کلاس ٹائمنگ یہاں ظاہر ہو جائے گی۔
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {students.map((student) => (
                  <div
                    key={student.id}
                    className="p-5 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200/80 dark:border-emerald-900/60 hover:border-amber-500/50 transition-all space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200/50 dark:border-emerald-900/40 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-base text-gray-900 dark:text-white">
                            {student.fullName}
                          </h3>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            {student.status}
                          </span>
                        </div>
                        <p className="text-xs text-brand-emerald dark:text-brand-gold font-medium">
                          Course: {student.selectedCourse}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {!isDemoSession && !isAdminPreview ? (
                          <>
                            <button
                              onClick={() => {
                                setReportModalStudent(student);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>روزانہ سبق درج کریں</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setExamModalStudent(student);
                                setExamForm({
                                  type: "Qaida test",
                                  date: new Date().toISOString().slice(0, 10),
                                  score: "90/100",
                                  result: "Pass",
                                  examinerNotes: "",
                                });
                              }}
                              className="px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                            >
                              <Star className="w-3.5 h-3.5" />
                              <span>Record Exam</span>
                            </button>
                          </>
                        ) : null}

                        <a
                          href={`https://wa.me/${String(student.whatsappNumber || "").replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>

                        {!isDemoSession && !isAdminPreview && (
                          <button
                            type="button"
                            onClick={() => setMsgModalStudent(student)}
                            className="px-3 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Parent Portal Chat</span>
                          </button>
                        )}

                        {student.meetingLink && (
                          <a
                            href={student.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>Join Class</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-100 dark:border-emerald-900/40">
                        <span className="text-[10px] text-gray-400 block font-medium">
                          کلاس کا وقت (Time)
                        </span>
                        <span className="font-bold text-gray-900 dark:text-white flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>{student.classTime || "Not specified"}</span>
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-100 dark:border-emerald-900/40">
                        <span className="text-[10px] text-gray-400 block font-medium">
                          کلاس کے دن (Days)
                        </span>
                        <span className="font-bold text-gray-900 dark:text-white flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 text-brand-emerald" />
                          <span>{student.classDays || "Mon, Wed, Fri"}</span>
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-100 dark:border-emerald-900/40">
                        <span className="text-[10px] text-gray-400 block font-medium">
                          دورانیہ (Duration)
                        </span>
                        <span className="font-bold text-gray-900 dark:text-white mt-0.5 block">
                          {student.classDuration || "30 mins"}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-100 dark:border-emerald-900/40">
                        <span className="text-[10px] text-gray-400 block font-medium">
                          Country & TimeZone
                        </span>
                        <span className="font-medium text-gray-700 dark:text-gray-300 truncate block mt-0.5">
                          {student.country || "—"} ({student.timeZone})
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Student Leave & Reschedule Requests Section */}
          {leaveRequests.length > 0 && (
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 dark:border-emerald-900 pb-3">
                <Calendar className="w-5 h-5 text-brand-emerald" />
                <h2 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                  Student Leave & Reschedule Requests (طلباء کی چھٹی کی درخواستیں)
                </h2>
              </div>

              <div className="space-y-3 text-xs">
                {leaveRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-100 dark:border-emerald-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 dark:text-white">
                          {req.studentName}
                        </span>
                        <span className="uppercase text-[9px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                          {req.type}
                        </span>
                        <span
                          className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
                            req.status === "approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : req.status === "rejected"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="text-gray-600 dark:text-gray-300 mt-1">
                        <strong>Date:</strong> {req.date} {req.preferredNewTime ? `• Reschedule to: ${req.preferredNewTime}` : ""}
                      </p>
                      <p className="text-gray-500 italic mt-0.5">
                        &quot;{req.reason}&quot;
                      </p>
                    </div>

                    {req.status === "pending" && !isDemoSession && !isAdminPreview && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleUpdateLeaveStatus(req.id, "approved")}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 shadow-sm"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          onClick={() => handleUpdateLeaveStatus(req.id, "rejected")}
                          className="px-3 py-1.5 rounded-xl bg-red-100 text-red-700 hover:bg-red-200 font-bold flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (1 Col): Teacher Bio & Availability */}
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-4">
            <h2 className="font-serif text-base font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-emerald-900 pb-2">
              Faculty Profile Details
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-gray-400 block">Experience</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {teacher.experienceYears || "Certified Qari"}
                </span>
              </div>

              <div>
                <span className="text-gray-400 block">Languages</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {(teacher.languages || ["English", "Urdu"]).join(", ")}
                </span>
              </div>

              <div>
                <span className="text-gray-400 block">Availability Slots</span>
                <span className="font-semibold text-amber-700 dark:text-brand-gold">
                  {teacher.availability || "Flexible international slots"}
                </span>
              </div>

              {teacher.qualifications && teacher.qualifications.length > 0 && (
                <div>
                  <span className="text-gray-400 block mb-1">Qualifications</span>
                  <ul className="space-y-1">
                    {teacher.qualifications.map((q, idx) => (
                      <li key={idx} className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Academy Contact */}
          {(() => {
            const waSupport = buildWhatsAppLink("general", undefined, settings);
            return waSupport ? (
              <div className="p-5 rounded-3xl bg-amber-950 text-white space-y-3">
                <h3 className="font-bold text-xs uppercase tracking-wider text-brand-gold">
                  Academy Faculty Support
                </h3>
                <p className="text-xs text-amber-100/80 leading-relaxed">
                  اگر طلباء کے ٹائم ٹیبل میں تبدیلی یا کسی قسم کی رہنمائی درکار ہو تو فوری رابطہ کریں:
                </p>
                <a
                  href={waSupport}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold w-full justify-center transition-all"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>WhatsApp Coordinator</span>
                </a>
              </div>
            ) : null;
          })()}
        </div>
      </div>

      {/* Record Daily Sabaq Modal */}
      {reportModalStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                  روزانہ کلاس رپورٹ: {reportModalStudent.fullName}
                </h3>
                <p className="text-xs text-brand-emerald dark:text-brand-gold">
                  Course: {reportModalStudent.selectedCourse}
                </p>
              </div>
              <button
                onClick={() => setReportModalStudent(null)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            {reportSuccess ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto animate-bounce" />
                <p className="font-bold text-base text-gray-900 dark:text-white">
                  کلاس رپورٹ کامیابی سے محفوظ ہو گئی!
                </p>
                <p className="text-xs text-gray-500">
                  یہ رپورٹ طالب علم کے پورٹل پر ظاہر ہو چکی ہے۔
                </p>
              </div>
            ) : (
              <form onSubmit={handleSaveDailyReport} className="space-y-4 text-xs">
                {reportError && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-semibold">
                    {reportError}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">کلاس کی تاریخ (Date)</label>
                    <input
                      type="date"
                      required
                      value={reportForm.date}
                      onChange={(e) => setReportForm({ ...reportForm, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">حاضری (Attendance)</label>
                    <select
                      value={reportForm.attendance}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, attendance: e.target.value as any })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    >
                      <option value="Present">حاضر (Present)</option>
                      <option value="Absent">غیر حاضر (Absent)</option>
                      <option value="Leave">رخصت (Leave)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1">آج کا سبق (Sabaq - New Lesson)</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. سورة البقرۃ آیات 1 تا 10 یا سبق نمبر 4 حرکات"
                    value={reportForm.sabaq}
                    onChange={(e) => setReportForm({ ...reportForm, sabaq: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">سبقی (حالیہ دہرائی - Sabqi)</label>
                    <input
                      type="text"
                      placeholder="e.g. گزشتہ صفحہ 12"
                      value={reportForm.sabqi}
                      onChange={(e) => setReportForm({ ...reportForm, sabqi: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">منزل (پرانی دہرائی - Manzil)</label>
                    <input
                      type="text"
                      placeholder="e.g. پارہ نمبر 1 مکمل"
                      value={reportForm.manzil}
                      onChange={(e) => setReportForm({ ...reportForm, manzil: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">تجوید کی غلطیاں (Mistakes count)</label>
                    <input
                      type="number"
                      min={0}
                      value={reportForm.tajweedMistakes}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, tajweedMistakes: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">کارکردگی ریٹنگ (1 to 5 Stars)</label>
                    <select
                      value={reportForm.rating}
                      onChange={(e) => setReportForm({ ...reportForm, rating: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    >
                      <option value={5}>⭐⭐⭐⭐⭐ ممتاز (Excellent)</option>
                      <option value={4}>⭐⭐⭐⭐ بہت اچھا (Very Good)</option>
                      <option value={3}>⭐⭐⭐ اچھا (Good)</option>
                      <option value={2}>⭐⭐ مزید توجہ کی ضرورت (Needs Effort)</option>
                      <option value={1}>⭐ ناقص (Poor)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Tajweed Focus (Rule Practiced)</label>
                    <input
                      type="text"
                      placeholder="e.g. Noon Sakinah / Ikhfa"
                      value={reportForm.tajweedFocus}
                      onChange={(e) => setReportForm({ ...reportForm, tajweedFocus: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Next Lesson Plan</label>
                    <input
                      type="text"
                      placeholder="e.g. Ayah 11-15 with Qalqalah"
                      value={reportForm.nextLesson}
                      onChange={(e) => setReportForm({ ...reportForm, nextLesson: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Daily Micro-Homework Task (Parent marks Done)</label>
                  <input
                    type="text"
                    placeholder="e.g. Practice Surah Al-Fatiha Ayah 1-7 twice before Maghrib"
                    value={reportForm.homeworkTask}
                    onChange={(e) => setReportForm({ ...reportForm, homeworkTask: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">استاد کے ریمارکس اور دعا (Teacher Feedback)</label>
                  <textarea
                    rows={2}
                    placeholder="ماشاء اللہ بہت عمدہ پڑھا، مخارج درست ہیں..."
                    value={reportForm.teacherNotes}
                    onChange={(e) => setReportForm({ ...reportForm, teacherNotes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-emerald-900">
                  <button
                    type="button"
                    onClick={() => setReportModalStudent(null)}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingReport}
                    className="px-5 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-bold"
                  >
                    {savingReport ? "Saving..." : "Save Daily Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Exam Assessment Modal */}
      {examModalStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-2">
              <h3 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                Record Exam — {examModalStudent.fullName}
              </h3>
              <button type="button" onClick={() => setExamModalStudent(null)} aria-label="Close" title="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveExam} className="space-y-3">
              <div>
                <label className="font-bold block mb-1">Exam Type</label>
                <select
                  value={examForm.type}
                  onChange={(e) => setExamForm({ ...examForm, type: e.target.value as ExamType })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                >
                  {EXAM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Date</label>
                  <input
                    type="date"
                    value={examForm.date}
                    onChange={(e) => setExamForm({ ...examForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Score / Grade *</label>
                  <input
                    type="text"
                    required
                    value={examForm.score}
                    onChange={(e) => setExamForm({ ...examForm, score: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold block mb-1">Result</label>
                <select
                  value={examForm.result}
                  onChange={(e) => setExamForm({ ...examForm, result: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                >
                  <option value="Pass">Pass</option>
                  <option value="Needs work">Needs work</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Examiner Notes</label>
                <textarea
                  rows={2}
                  value={examForm.examinerNotes}
                  onChange={(e) => setExamForm({ ...examForm, examinerNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setExamModalStudent(null)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
                <button type="submit" disabled={savingExam} className="px-5 py-2 rounded-xl bg-blue-700 text-white font-bold">
                  {savingExam ? "Saving..." : "Save Exam"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Weekly Availability Editor Modal */}
      {availModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-2">
              <h3 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                Edit My Weekly Availability
              </h3>
              <button type="button" onClick={() => setAvailModalOpen(false)} aria-label="Close" title="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAvailability} className="space-y-3">
              <div>
                <label className="font-bold block mb-1">My Timezone</label>
                <select
                  value={availTimezone}
                  onChange={(e) => setAvailTimezone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                >
                  {COMMON_TIMEZONES.map((tz) => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
                </select>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {availSlots.map((slot, idx) => (
                  <div key={idx} className="grid grid-cols-4 gap-2">
                    <select
                      value={slot.day}
                      onChange={(e) => {
                        const next = [...availSlots];
                        next[idx] = { ...slot, day: e.target.value };
                        setAvailSlots(next);
                      }}
                      className="px-2 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {WEEKDAY_KEYS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <select
                      value={slot.startTime}
                      onChange={(e) => {
                        const next = [...availSlots];
                        next[idx] = { ...slot, startTime: e.target.value };
                        setAvailSlots(next);
                      }}
                      className="px-2 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {TEACHER_TIME_SLOTS.map((ts) => <option key={ts.value} value={ts.value}>{ts.label}</option>)}
                    </select>
                    <select
                      value={slot.endTime}
                      onChange={(e) => {
                        const next = [...availSlots];
                        next[idx] = { ...slot, endTime: e.target.value };
                        setAvailSlots(next);
                      }}
                      className="px-2 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {TEACHER_TIME_SLOTS.map((ts) => <option key={ts.value} value={ts.value}>{ts.label}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAvailSlots(availSlots.filter((_, i) => i !== idx))}
                      className="px-2 py-1 rounded-lg border border-rose-200 text-rose-600 font-bold"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAvailSlots([...availSlots, { day: "Mon", startTime: "16:00", endTime: "21:00" }])}
                className="px-3 py-1.5 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-300 font-bold"
              >
                + Add Time Slot
              </button>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAvailModalOpen(false)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
                <button type="submit" disabled={savingAvail} className="px-5 py-2 rounded-xl bg-emerald-900 text-white font-bold">
                  {savingAvail ? "Saving..." : "Save Availability"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Teacher Leave / Cancel Class Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-2">
              <h3 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                Leave / Cancel Class Request
              </h3>
              <button type="button" onClick={() => setCancelModalOpen(false)} aria-label="Close" title="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitCancelOrLeave} className="space-y-3">
              <div>
                <label className="font-bold block mb-1">Request Type</label>
                <select
                  value={cancelForm.type}
                  onChange={(e) => setCancelForm({ ...cancelForm, type: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                >
                  <option value="cancel_class">Cancel Specific Student Class (Grants Makeup Credit)</option>
                  <option value="leave">Full Day Teacher Leave</option>
                </select>
              </div>
              {cancelForm.type === "cancel_class" && (
                <div>
                  <label className="font-bold block mb-1">Student</label>
                  <select
                    required
                    value={cancelForm.studentId}
                    onChange={(e) => setCancelForm({ ...cancelForm, studentId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="">-- Choose Student --</option>
                    {students.map((st) => <option key={st.id} value={st.id}>{st.fullName}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="font-bold block mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={cancelForm.date}
                  onChange={(e) => setCancelForm({ ...cancelForm, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Reason *</label>
                <textarea
                  rows={2}
                  required
                  value={cancelForm.reason}
                  onChange={(e) => setCancelForm({ ...cancelForm, reason: e.target.value })}
                  placeholder="Provide reason for cancellation or leave..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCancelModalOpen(false)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
                <button type="submit" disabled={savingCancel} className="px-5 py-2 rounded-xl bg-amber-800 text-white font-bold">
                  {savingCancel ? "Submitting..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Parent <-> Teacher Portal Messaging Modal */}
      {msgModalStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-2">
              <div>
                <h3 className="font-serif text-base font-bold text-gray-900 dark:text-white">
                  Parent Chat — {msgModalStudent.fullName}
                </h3>
                <p className="text-[10px] text-gray-500">Logged &amp; visible to Academy Administration (Safeguarding policy)</p>
              </div>
              <button type="button" onClick={() => setMsgModalStudent(null)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {portalMessages.filter((m) => m.studentId === msgModalStudent.id).length === 0 ? (
                <p className="py-6 text-center text-gray-500">No messages exchanged with parent yet.</p>
              ) : (
                portalMessages
                  .filter((m) => m.studentId === msgModalStudent.id)
                  .map((pm) => (
                    <div
                      key={pm.id}
                      className={`p-3 rounded-xl border ${
                        pm.senderRole === "teacher"
                          ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 ml-4"
                          : "bg-gray-50 dark:bg-[#081d16] border-gray-200 dark:border-emerald-900 mr-4"
                      }`}
                    >
                      <div className="flex justify-between font-bold text-[10px]">
                        <span>{pm.senderName} ({pm.senderRole})</span>
                        <span className="text-gray-400">{pm.createdAt?.slice(0, 10)}</span>
                      </div>
                      <p className="mt-1 text-gray-800 dark:text-gray-200">{pm.message}</p>
                    </div>
                  ))
              )}
            </div>
            <form onSubmit={handleSendParentMessage} className="flex gap-2 pt-2 border-t border-gray-100 dark:border-emerald-900">
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                disabled={isDemoSession || isAdminPreview}
                placeholder={isDemoSession ? "Read-only demo mode" : "Send note to parent..."}
                className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
              />
              <button
                type="submit"
                disabled={sendingMsg || isDemoSession || isAdminPreview || !msgText.trim()}
                className="px-4 py-2 rounded-xl bg-brand-deep text-white font-bold disabled:opacity-50"
              >
                {sendingMsg ? "..." : "Send"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal (Forced on First Login or User Triggered) */}
      <PortalChangePasswordModal
        open={mustForcePasswordChange || changePassOpen}
        forced={mustForcePasswordChange}
        role="teacher"
        onClose={() => setChangePassOpen(false)}
        onSuccess={async () => {
          setChangePassOpen(false);
          await checkAuth();
        }}
      />
    </div>
  );
}

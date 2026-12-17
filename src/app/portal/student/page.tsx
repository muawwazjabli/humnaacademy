"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Clock,
  Calendar,
  Video,
  User,
  BookOpen,
  MessageCircle,
  LogOut,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Phone,
  Globe,
  Award,
  CreditCard,
  FileText,
  Star,
  Send,
  Upload,
  Sparkles,
  Key,
  Lock,
} from "lucide-react";
import {
  DailyClassReport,
  ExamRecord,
  FeeRecord,
  LeaveRequestRecord,
  MakeupClassRecord,
  MonthlyParentReport,
  PortalMessageRecord,
  ReminderRecord,
  StudentRecord,
  TeacherProfile,
} from "@/types";
import { DigitalQuranReader } from "@/components/DigitalQuranReader";
import { CertificateModal } from "@/components/CertificateModal";
import { FeeReceiptModal, ParentReportPrintModal } from "@/components/ReceiptAndReportModals";
import { getNextClassSummary, extractStudentSchedule, format24hTo12h } from "@/lib/schedule-utils";
import { buildWhatsAppLink } from "@/lib/constants";
import { usePublicData } from "@/components/PublicDataContext";
import {
  PortalForgotPasswordPanel,
  PortalChangePasswordModal,
} from "@/components/PortalPasswordTools";

export default function StudentPortalPage() {
  const { settings } = usePublicData();
  const academyName = (settings?.academyName || "our academy").trim();
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [siblings, setSiblings] = useState<StudentRecord[]>([]);
  const [activeChildId, setActiveChildId] = useState<string>("");
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [isAdminPreview, setIsAdminPreview] = useState(false);
  const [isDemoSession, setIsDemoSession] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<"overview" | "diary" | "exams" | "reports" | "fees" | "messages" | "reader">("overview");
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [parentReports, setParentReports] = useState<MonthlyParentReport[]>([]);
  const [makeups, setMakeups] = useState<MakeupClassRecord[]>([]);
  const [academyMessages, setAcademyMessages] = useState<ReminderRecord[]>([]);
  const [portalMessages, setPortalMessages] = useState<PortalMessageRecord[]>([]);
  const [newMessageText, setNewMessageText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [receiptModalFee, setReceiptModalFee] = useState<FeeRecord | null>(null);
  const [printReportModal, setPrintReportModal] = useState<MonthlyParentReport | null>(null);

  // Password Reset & Change
  const [forgotMode, setForgotMode] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [demoLoginLoading, setDemoLoginLoading] = useState(false);

  // Daily Reports & Progress
  const [dailyReports, setDailyReports] = useState<DailyClassReport[]>([]);

  // Leave Requests
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestRecord[]>([]);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    type: "absence" as "absence" | "leave" | "reschedule" | "teacher_change",
    date: new Date().toISOString().slice(0, 10),
    preferredNewTime: "",
    reason: "",
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveError, setLeaveError] = useState("");
  const [leaveFeedback, setLeaveFeedback] = useState("");

  // Fees
  const [feeRecords, setFeeRecords] = useState<FeeRecord[]>([]);
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeForm, setFeeForm] = useState({
    month: new Date().toLocaleString("en-US", { month: "long", year: "numeric" }),
    amount: "$40",
    receiptUrl: "",
    notes: "",
  });
  const [submittingFee, setSubmittingFee] = useState(false);

  // Certificate Modal
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [selectedCert, setSelectedCert] = useState<{
    courseName: string;
    issueDate?: string;
    certificateId?: string;
  } | null>(null);

  // Login form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const checkAuth = async (childIdOverride?: string) => {
    try {
      const targetParam = childIdOverride ? `?childId=${encodeURIComponent(childIdOverride)}` : "";
      const res = await fetch(`/api/portal/student/me${targetParam}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStudent(data.student);
        setSiblings(data.siblings || [data.student]);
        setActiveChildId(data.activeChildId || data.student?.id || "");
        setTeacher(data.teacher);
        setIsAdminPreview(Boolean(data.isAdminPreview));
        setIsDemoSession(Boolean(data.isDemoSession || data.student?.isDemo));
        setAcademyMessages(data.messages || []);

        const baseQuery = `?role=student${data.student?.id ? `&childId=${encodeURIComponent(data.student.id)}` : ""}`;
        // Load daily reports, leaves, fees, exams, monthly reports, makeups & parent messages in parallel
        const [rRes, lRes, fRes, exRes, prRes, mkRes, msgRes] = await Promise.all([
          fetch(`/api/portal/daily-reports${baseQuery}`, { cache: "no-store" }),
          fetch(`/api/portal/leave-requests${baseQuery}`, { cache: "no-store" }),
          fetch(`/api/portal/fees${baseQuery}`, { cache: "no-store" }),
          fetch(`/api/portal/exams${baseQuery}`, { cache: "no-store" }),
          fetch(`/api/portal/parent-reports${baseQuery}`, { cache: "no-store" }),
          fetch(`/api/portal/makeups${baseQuery}`, { cache: "no-store" }),
          fetch(`/api/portal/messages${baseQuery}`, { cache: "no-store" }),
        ]);

        if (rRes.ok) {
          const rData = await rRes.json();
          setDailyReports(rData.reports || []);
        }
        if (lRes.ok) {
          const lData = await lRes.json();
          setLeaveRequests(lData.requests || []);
        }
        if (fRes.ok) {
          const fData = await fRes.json();
          setFeeRecords(fData.fees || []);
        }
        if (exRes.ok) {
          const exData = await exRes.json();
          setExams(exData.exams || []);
        }
        if (prRes.ok) {
          const prData = await prRes.json();
          setParentReports(prData.reports || []);
        }
        if (mkRes.ok) {
          const mkData = await mkRes.json();
          setMakeups(mkData.makeups || []);
        }
        if (msgRes.ok) {
          const msgData = await msgRes.json();
          setPortalMessages(msgData.messages || []);
        }
      } else {
        setStudent(null);
        setTeacher(null);
      }
    } catch {
      setStudent(null);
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
      const res = await fetch("/api/portal/student/login", {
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
      setLoginError(err.message || "Invalid credentials.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/portal/student/logout", { method: "POST" });
      setStudent(null);
      setTeacher(null);
      setIsDemoSession(false);
    } catch {
      // ignore
    }
  };

  const toggleHomeworkDone = async (reportId: string, nextDone: boolean) => {
    if (isDemoSession || isAdminPreview) {
      alert("Demo & preview sessions are read-only.");
      return;
    }
    try {
      const res = await fetch("/api/portal/daily-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reportId, homeworkDoneByParent: nextDone }),
      });
      if (res.ok) {
        setDailyReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, homeworkDoneByParent: nextDone } : r))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleSendPortalMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() || !student) return;
    if (isDemoSession || isAdminPreview) {
      alert("Demo and preview sessions are read-only showcase accounts.");
      return;
    }
    setSendingMsg(true);
    try {
      const res = await fetch("/api/portal/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterRole: "student", studentId: student.id, message: newMessageText }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to send message.");
      if (json.message) {
        setPortalMessages((prev) => [...prev, json.message]);
        setNewMessageText("");
      }
    } catch (err: any) {
      alert(err?.message || "Could not send message.");
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveError("");
    setLeaveFeedback("");
    if (isDemoSession || isAdminPreview) {
      setLeaveError("Demo and read-only preview sessions cannot submit leave or reschedule requests.");
      return;
    }
    setSubmittingLeave(true);
    try {
      const res = await fetch("/api/portal/leave-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...leaveForm,
          requesterRole: "student",
          studentId: student?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit request.");
      if (data.request) {
        setLeaveRequests((prev) => [data.request, ...prev]);
      }
      setLeaveModalOpen(false);
      setLeaveFeedback(
        leaveForm.type === "reschedule"
          ? `Reschedule request submitted for ${leaveForm.date}. Academy admin will review and assign your new slot.`
          : leaveForm.type === "teacher_change"
          ? "Teacher change request submitted cleanly for academy review."
          : `Request submitted for ${leaveForm.date}.`
      );
      setLeaveForm({
        type: "absence",
        date: student?.timeZone
          ? new Intl.DateTimeFormat("en-CA", { timeZone: student.timeZone }).format(new Date())
          : new Date().toISOString().slice(0, 10),
        preferredNewTime: "",
        reason: "",
      });
    } catch (err: any) {
      setLeaveError(err?.message || "Could not submit your request. Please try again.");
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleSubmitFeeProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminPreview) {
      alert("Read-only Admin Preview cannot submit payment proofs.");
      return;
    }
    setSubmittingFee(true);
    try {
      const res = await fetch("/api/portal/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(feeForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit");
      setFeeRecords((prev) => [data.fee, ...prev]);
      setFeeModalOpen(false);
      alert("Payment proof submitted successfully! The administration will verify it.");
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmittingFee(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-brand-emerald" />
        <p className="text-xs text-gray-500">Loading student learning portal...</p>
      </div>
    );
  }

  // Not logged in: Show Login Screen
  if (!student) {
    return (
      <div className="py-16 max-w-md mx-auto px-4 sm:px-6 animate-fadeIn">
        <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800/80 shadow-2xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold flex items-center justify-center mx-auto">
              <GraduationCap className="w-7 h-7" />
            </div>
            <h1 className="font-serif text-2xl font-bold text-gray-900 dark:text-white">
              Student Portal Login
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              طالب علم اپنی کلاس کی ٹائمنگ اور پروفائل دیکھنے کے لیے لاگ اِن کریں۔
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
              role="student"
              onBack={() => {
                setForgotMode(false);
                setLoginError("");
              }}
            />
          ) : (
            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Student Username / Email / WhatsApp
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username, email, or phone"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-emerald"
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
                    className="text-[11px] font-semibold text-brand-emerald dark:text-brand-gold hover:underline"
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
                    placeholder="Enter your portal password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-emerald"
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
                className="w-full py-3 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Logging In...</span>
                  </>
                ) : (
                  <span>Sign In to Student Portal</span>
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
                      body: JSON.stringify({ role: "student" }),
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
                <span>{demoLoginLoading ? "Opening Demo..." : "Try Demo Student Account"}</span>
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-gray-100 dark:border-emerald-900/60 text-center space-y-2">
            <p className="text-[11px] text-gray-500">
              اگر آپ کے پاس یوزر نیم یا پاسورڈ نہیں ہے تو اکیڈمی ایڈمن سے رابطہ کریں:
            </p>
            {(() => {
              const waCreds = buildWhatsAppLink(
                "general",
                { customMessage: `Assalam-o-Alaikum, I need my Student Portal credentials for ${academyName}.` },
                settings
              );
              return waCreds ? (
                <a
                  href={waCreds}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] hover:bg-emerald-100"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Contact Academy on WhatsApp</span>
                </a>
              ) : null;
            })()}
          </div>
        </div>
      </div>
    );
  }

  // Logged in: Display Student Profile, Tabs & Features
  const mustForcePasswordChange = Boolean(student.mustChangePassword && !isAdminPreview && !isDemoSession);

  return (
    <div className="py-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 animate-fadeIn">
      {isDemoSession && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>DEMO MODE (Read-Only Showcase) — Isolated sample student data. Real records are never visible here.</span>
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
            <span>Admin Read-Only Preview Mode — Changes &amp; password updates are disabled.</span>
          </div>
          <Link href="/admin/students" className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700">
            Back to Admin
          </Link>
        </div>
      )}

      {siblings.length > 1 && (
        <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-emerald-900 dark:text-emerald-200">Switch Child Profile (Family Account):</span>
          {siblings.map((sib) => (
            <button
              key={sib.id}
              type="button"
              onClick={() => checkAuth(sib.id)}
              className={`px-3 py-1 rounded-xl font-bold transition-colors ${
                sib.id === activeChildId
                  ? "bg-brand-deep text-white"
                  : "bg-white dark:bg-[#081d16] text-gray-700 dark:text-gray-200 border border-emerald-200 dark:border-emerald-800"
              }`}
            >
              {sib.fullName}
            </button>
          ))}
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-gradient-to-r from-brand-deep via-[#0e3b2e] to-brand-emerald rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-brand-gold text-xs font-semibold border border-white/10">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{student.isDemo ? "Demo Student Learning Profile (Sample)" : "Active Student Learning Profile"}</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold">{student.fullName}</h1>
          <p className="text-xs sm:text-sm text-brand-cream/80 max-w-xl">
            {student.selectedCourse} • Enrolled {student.enrollmentDate}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isAdminPreview && !isDemoSession && (
            <button
              onClick={() => setChangePassOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold transition-all"
            >
              <Key className="w-3.5 h-3.5 text-brand-gold" />
              <span>Change Password</span>
            </button>
          )}

          <button
            onClick={() => setCertModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-gold hover:bg-brand-goldDark text-brand-deep text-xs font-bold transition-all shadow-md"
          >
            <Award className="w-4 h-4" />
            <span>Course Certificate</span>
          </button>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-emerald-900 pb-2 overflow-x-auto text-xs">
        {[
          { key: "overview", label: "Overview & Schedule", icon: Clock },
          { key: "diary", label: `Sabaq Diary (${dailyReports.length})`, icon: FileText },
          { key: "exams", label: `Exam Results (${exams.length})`, icon: Award },
          { key: "reports", label: `Monthly Reports (${parentReports.length})`, icon: Star },
          { key: "fees", label: "Fees & Receipts", icon: CreditCard },
          { key: "messages", label: `Messages (${portalMessages.length + academyMessages.length})`, icon: MessageCircle },
          { key: "reader", label: "Quran Reader", icon: BookOpen },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`px-4 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === tab.key
                  ? "bg-brand-deep text-white shadow-sm"
                  : "bg-gray-100 dark:bg-[#081d16] text-gray-600 dark:text-gray-300 hover:bg-gray-200"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview & Schedule */}
      {activeTab === "overview" && (() => {
        const nextClass = getNextClassSummary(student);
        const structured = extractStudentSchedule(student);
        const makeupAvailableCount = makeups.filter(
          (m) => m.status === "credit_available" || m.status === "scheduled"
        ).length;
        return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
          {/* Left Column (2 Cols): Next Class, Schedule & Live Join */}
          <div className="lg:col-span-2 space-y-6">
            {/* Next Class Highlight + Makeup Balance */}
            <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-900 to-emerald-800 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-400 text-emerald-950">
                    Next Class: {nextClass.nextDayLabel}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/15">
                    Makeup Balance: {student.makeupBalance ?? makeupAvailableCount} credit(s)
                  </span>
                </div>
                <p className="text-xl font-bold mt-2">
                  {nextClass.time12h} ({nextClass.durationMinutes} mins)
                </p>
                <p className="text-xs text-emerald-100/80">
                  Days: {structured.weekdays.join(", ")} • Timezone: {structured.timezone}
                </p>
              </div>
              {student.meetingLink ? (
                <a
                  href={student.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-xs shadow-md shrink-0"
                >
                  <Video className="w-4 h-4" />
                  Join Class Now
                </a>
              ) : !isDemoSession && !isAdminPreview ? (
                <button
                  type="button"
                  onClick={() => {
                    setLeaveError("");
                    setLeaveModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs shrink-0"
                >
                  <Calendar className="w-4 h-4" />
                  Submit Absence Notice
                </button>
              ) : null}
            </div>

            {/* Class Schedule Card */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-brand-emerald dark:text-brand-gold" />
                  <h2 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                    Class Schedule & Timing (کلاس کی ٹائمنگ اور شیڈول)
                  </h2>
                </div>
                {!isDemoSession && !isAdminPreview ? (
                  <button
                    onClick={() => setLeaveModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl border border-brand-emerald text-brand-emerald dark:text-brand-gold font-bold text-xs hover:bg-brand-cream/30"
                  >
                    Request Leave / Reschedule
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-bold">
                    Demo View (Read-Only)
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-100 dark:border-emerald-900/60 space-y-1">
                  <span className="text-[11px] text-gray-400 font-medium block">کلاس کا وقت (Class Time)</span>
                  <p className="text-base font-bold text-gray-900 dark:text-white">
                    {student.classTime || "Timing to be announced"}
                  </p>
                  <span className="text-[10px] text-gray-500">
                    {student.timeZone || "Pakistan Time (PKT)"}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-100 dark:border-emerald-900/60 space-y-1">
                  <span className="text-[11px] text-gray-400 font-medium block">کلاس کے دن (Class Days)</span>
                  <p className="text-base font-bold text-gray-900 dark:text-white">
                    {student.classDays || "Mon, Wed, Fri"}
                  </p>
                  <span className="text-[10px] text-gray-500">Weekly schedule</span>
                </div>

                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-100 dark:border-emerald-900/60 space-y-1">
                  <span className="text-[11px] text-gray-400 font-medium block">دورانیہ (Duration)</span>
                  <p className="text-base font-bold text-gray-900 dark:text-white">
                    {student.classDuration || "30 mins"}
                  </p>
                  <span className="text-[10px] text-brand-emerald">1-on-1 Individual Class</span>
                </div>
              </div>

              {/* Live Class Join Section */}
              <div className="p-5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-emerald-950 dark:text-emerald-100 flex items-center gap-2">
                    <Video className="w-4 h-4 text-emerald-600 dark:text-brand-gold" />
                    <span>Online Live Classroom</span>
                  </h3>
                  <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                    {student.meetingLink
                      ? "اپنی کلاس شروع ہونے پر نیچے دیے گئے بٹن پر کلک کر کے شامل ہوں۔"
                      : "آپ کا استاد کلاس کے وقت واٹس ایپ پر لائیو کلاس کا لنک شیئر کرے گا۔"}
                  </p>
                </div>

                {student.meetingLink ? (
                  <a
                    href={student.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-2 shrink-0"
                  >
                    <Video className="w-4 h-4" />
                    <span>Join Live Class</span>
                  </a>
                ) : (
                  (() => {
                    const waLinkAsk = buildWhatsAppLink(
                      "general",
                      { customMessage: `Assalam-o-Alaikum, I am ${student.fullName}. Please share my class link.` },
                      settings
                    );
                    return waLinkAsk ? (
                      <a
                        href={waLinkAsk}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Ask for Link on WhatsApp</span>
                      </a>
                    ) : null;
                  })()
                )}
              </div>
            </div>

            {/* Quran Learning Visualization, Attendance Streak & Achievement Badges (Private — No Public Ranking) */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-emerald-900 pb-3">
                <h2 className="font-serif text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-brand-gold" />
                  <span>Learning Progress &amp; Milestones</span>
                </h2>
                <span className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold">
                  🔥 {student.attendanceStreak ?? 0}-Class Attendance Streak
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-[#081d16] space-y-1.5">
                  <div className="flex justify-between font-bold">
                    <span>Noorani / Madani Qaida</span>
                    <span>Lesson {student.qaidaLesson ?? 0} / 28</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-emerald-950 overflow-hidden">
                    <div
                      className="h-full bg-brand-emerald rounded-full transition-all"
                      style={{ width: `${Math.min(100, Math.round(((student.qaidaLesson ?? 0) / 28) * 100))}%` }}
                    />
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-[#081d16] space-y-1.5">
                  <div className="flex justify-between font-bold">
                    <span>Nazra Quran Progress</span>
                    <span>Juz {student.nazraJuz ?? 0} / 30</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-emerald-950 overflow-hidden">
                    <div
                      className="h-full bg-brand-gold rounded-full transition-all"
                      style={{ width: `${Math.min(100, Math.round(((student.nazraJuz ?? 0) / 30) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                  30-Juz Hifz / Completion Tracker ({(student.hifzCompletedJuz || []).length} Completed)
                </span>
                <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5">
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((juz) => {
                    const done = (student.hifzCompletedJuz || []).includes(juz);
                    return (
                      <div
                        key={juz}
                        title={`Juz ${juz}${done ? " — Completed" : ""}`}
                        className={`h-7 rounded-lg flex items-center justify-center text-[10px] font-bold border ${
                          done
                            ? "bg-emerald-600 border-emerald-700 text-white"
                            : "bg-gray-50 dark:bg-[#081d16] border-gray-200 dark:border-emerald-900 text-gray-500"
                        }`}
                      >
                        {juz}
                      </div>
                    );
                  })}
                </div>
              </div>

              {(student.earnedBadges && student.earnedBadges.length > 0) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {student.earnedBadges.map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold"
                    >
                      <Award className="w-3 h-3 text-brand-gold" /> {badge}
                    </span>
                  ))}
                </div>
              )}

              {/* Earned Certificates (Admin Issued) */}
              {((student.certificates || []).filter((c) => c.status !== "revoked").length > 0) && (
                <div className="pt-3 border-t border-gray-100 dark:border-emerald-900 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-brand-emerald dark:text-brand-gold block">
                    Earned Course Certificates
                  </span>
                  <div className="space-y-2">
                    {(student.certificates || [])
                      .filter((c) => c.status !== "revoked")
                      .map((cert) => (
                        <div
                          key={cert.id}
                          className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-gray-900 dark:text-white">{cert.courseName}</p>
                            <p className="text-[10px] text-gray-500">
                              Issued {cert.issuedAt} • Ref: {cert.referenceId}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCert({
                                courseName: cert.courseName,
                                issueDate: cert.issuedAt,
                                certificateId: cert.referenceId,
                              });
                              setCertModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-brand-deep text-white font-bold text-[11px] hover:bg-brand-emerald shrink-0"
                          >
                            View / Print PDF
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Leave Requests Status */}
            {leaveFeedback && leaveRequests.length === 0 && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
                {leaveFeedback}
              </div>
            )}
            {leaveRequests.length > 0 && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-3">
                <h3 className="font-serif text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-brand-emerald" />
                  <span>My Leave & Reschedule Requests (درخواستیں)</span>
                </h3>
                <div className="space-y-2 text-xs">
                  {leaveFeedback && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-semibold">
                      {leaveFeedback}
                    </div>
                  )}
                  {leaveRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-xl bg-gray-50 dark:bg-[#081d16] flex items-center justify-between gap-2 border border-gray-100 dark:border-emerald-950"
                    >
                      <div>
                        <span className="font-bold text-gray-900 dark:text-white capitalize">
                          {req.type.replace("_", " ")}: {req.date}
                          {req.preferredNewTime ? ` (${req.preferredNewTime})` : ""}
                        </span>
                        <p className="text-gray-500">{req.reason}</p>
                        {req.adminNotes && (
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
                            Academy Response: {req.adminNotes}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          req.status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : req.status === "rejected" || req.status === "declined"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {req.status === "rejected" || req.status === "declined"
                          ? "Declined"
                          : req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column (1 Col): Assigned Teacher & Profile Details */}
          <div className="space-y-6">
            {/* Assigned Teacher Card */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 dark:border-emerald-900 pb-3">
                <User className="w-5 h-5 text-brand-emerald dark:text-brand-gold" />
                <h2 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
                  Assigned Teacher (آپ کے استاد)
                </h2>
              </div>

              {teacher ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    {teacher.photoUrl ? (
                      <img
                        src={teacher.photoUrl}
                        alt={teacher.name}
                        className="w-14 h-14 rounded-2xl object-cover border border-brand-gold/40"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-brand-deep text-brand-gold font-bold flex items-center justify-center text-lg">
                        {teacher.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                        {teacher.name}
                      </h3>
                      <p className="text-xs text-brand-emerald dark:text-brand-gold font-medium">
                        {teacher.title}
                      </p>
                      <span className="text-[10px] text-gray-400">
                        Experience: {teacher.experienceYears || "Certified Qari"}
                      </span>
                    </div>
                  </div>

                  {teacher.bio && (
                    <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-3">
                      {teacher.bio}
                    </p>
                  )}

                  <div className="pt-2 border-t border-gray-100 dark:border-emerald-900/60 text-[11px] text-gray-500 space-y-1">
                    <p>
                      <strong>Languages:</strong> {(teacher.languages || ["English", "Urdu"]).join(", ")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] text-center space-y-1">
                  <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                    {student.assignedTeacherName || "Teacher Allocation in Progress"}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    اکیڈمی کوآرڈینیٹر آپ کے لیے موزوں استاد تفویض کر رہے ہیں۔
                  </p>
                </div>
              )}
            </div>

            {/* Student Profile Card */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-3">
              <h2 className="font-serif text-base font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-emerald-900 pb-2">
                Student Information (پروفائل ریکارڈ)
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-gray-50 dark:border-emerald-950">
                  <span className="text-gray-400">Parent / Guardian:</span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {student.parentName || "—"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-50 dark:border-emerald-950">
                  <span className="text-gray-400">WhatsApp:</span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {student.whatsappNumber}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-50 dark:border-emerald-950">
                  <span className="text-gray-400">Country:</span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {student.country || "International"}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-gray-400">Time Zone:</span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {student.timeZone}
                  </span>
                </div>
              </div>
            </div>

            {/* Academy Support Help & PWA Install Tip */}
            <div className="p-5 rounded-3xl bg-emerald-950 text-white space-y-3">
              <h3 className="font-bold text-xs uppercase tracking-wider text-brand-gold">
                Need Help or Schedule Change?
              </h3>
              <p className="text-xs text-brand-cream/80 leading-relaxed">
                اگر کلاس کی ٹائمنگ تبدیل کروانی ہو یا کوئی سوال ہو تو اکیڈمی سے رابطہ کریں:
              </p>
              {(() => {
                const waSupport = buildWhatsAppLink("general", undefined, settings);
                return waSupport ? (
                  <a
                    href={waSupport}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold w-full justify-center transition-all"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    <span>WhatsApp Coordinator</span>
                  </a>
                ) : null;
              })()}
              <p className="text-[10px] text-emerald-200/75 pt-2 border-t border-white/10">
                Tip: Add this Portal to your phone home screen via Browser Menu → &ldquo;Add to Home Screen&rdquo; / &ldquo;Install App&rdquo;.
              </p>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Tab 2: Daily Sabaq & Progress Diary */}
      {activeTab === "diary" && (
        <div className="space-y-6 animate-fadeIn">
          <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-emerald-900 pb-4">
              <div>
                <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-brand-emerald" />
                  <span>Daily Learning Diary & Progress Reports (روزانہ سبق ڈائری)</span>
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  ہر کلاس کے بعد استاد کا دیا گیا سبق، دہرائی، تجوید کی غلطیاں اور فیڈ بیک۔
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {dailyReports.length} Classes Recorded
              </span>
            </div>

            {dailyReports.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <FileText className="w-12 h-12 text-gray-300 mx-auto" />
                <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                  No class reports recorded yet.
                </p>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  جیسے ہی آپ کا استاد کلاس مکمل کر کے رپورٹ درج کرے گا، آپ کا روزانہ کا سبق یہاں ظاہر ہو جائے گا۔
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {dailyReports.map((report) => (
                  <div
                    key={report.id}
                    className="p-5 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200/80 dark:border-emerald-900/60 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200/60 dark:border-emerald-900/40 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-gray-900 dark:text-white">
                          Date: {report.date}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            report.attendance === "Present"
                              ? "bg-emerald-100 text-emerald-800"
                              : report.attendance === "Absent"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {report.attendance}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 text-amber-500">
                        {Array.from({ length: report.rating || 5 }).map((_, idx) => (
                          <Star key={idx} className="w-4 h-4 fill-current" />
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-100 dark:border-emerald-900/40 space-y-1">
                        <span className="text-[10px] text-brand-emerald font-bold uppercase block">
                          آج کا نیا سبق (Sabaq)
                        </span>
                        <p className="font-bold text-gray-900 dark:text-white text-sm">
                          {report.sabaq || "—"}
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-100 dark:border-emerald-900/40 space-y-1">
                        <span className="text-[10px] text-gray-400 font-bold uppercase block">
                          حالیہ دہرائی (Sabqi)
                        </span>
                        <p className="font-semibold text-gray-800 dark:text-gray-200">
                          {report.sabqi || "—"}
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-100 dark:border-emerald-900/40 space-y-1">
                        <span className="text-[10px] text-gray-400 font-bold uppercase block">
                          پرانی دہرائی (Manzil)
                        </span>
                        <p className="font-semibold text-gray-800 dark:text-gray-200">
                          {report.manzil || "—"}
                        </p>
                      </div>
                    </div>

                    {report.homeworkTask && (
                      <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 block">
                            Daily Micro-Homework:
                          </span>
                          <p className="text-gray-800 dark:text-gray-200 font-medium">{report.homeworkTask}</p>
                        </div>
                        {!isDemoSession && !isAdminPreview ? (
                          <button
                            type="button"
                            onClick={() => toggleHomeworkDone(report.id, !report.homeworkDoneByParent)}
                            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] shrink-0 transition-colors ${
                              report.homeworkDoneByParent
                                ? "bg-emerald-600 text-white"
                                : "bg-white dark:bg-[#0b231b] border border-amber-300 text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                            }`}
                          >
                            {report.homeworkDoneByParent ? "✓ Parent Marked Done" : "Mark Homework Done"}
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                            {report.homeworkDoneByParent ? "✓ Sample Completed (Read-Only)" : "Sample Task (Read-Only)"}
                          </span>
                        )}
                      </div>
                    )}

                    {report.teacherNotes && (
                      <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900 text-xs">
                        <span className="text-[11px] font-bold text-brand-emerald block mb-0.5">
                          Teacher Feedback & Duas:
                        </span>
                        <p className="text-gray-700 dark:text-gray-300 italic">
                          &quot;{report.teacherNotes}&quot;
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Exam Results */}
      {activeTab === "exams" && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-5 animate-fadeIn">
          <div className="border-b border-gray-100 dark:border-emerald-900 pb-4">
            <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-brand-emerald" />
              <span>Exam & Assessment Results</span>
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Official Qaida, Nazra, Tajweed, Hifz, and monthly evaluation grades.
            </p>
          </div>
          {exams.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-500">No formal exams or assessments recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {exams.map((ex) => (
                <div key={ex.id} className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-100 dark:border-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-gray-900 dark:text-white">{ex.type}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ex.result === "Pass" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {ex.result}
                      </span>
                    </div>
                    <p className="text-gray-500 mt-0.5">{ex.date} • Examiner: {ex.teacherName || "Academy Examiner"}</p>
                    {ex.examinerNotes && <p className="text-gray-700 dark:text-emerald-100/90 mt-1 italic">{ex.examinerNotes}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-base font-bold text-emerald-800 dark:text-amber-300">{ex.score}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Monthly Parent Reports */}
      {activeTab === "reports" && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-5 animate-fadeIn">
          <div className="border-b border-gray-100 dark:border-emerald-900 pb-4">
            <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Star className="w-5 h-5 text-brand-emerald" />
              <span>Monthly Parent Progress Reports</span>
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Download or print official monthly reports combining attendance, Sabaq progress, exams & fee status.
            </p>
          </div>
          {parentReports.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-500">No monthly parent reports published yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {parentReports.map((rep) => (
                <div key={rep.id} className="p-5 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-900 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-base text-gray-900 dark:text-white">{rep.month}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {rep.attendanceRatePct}% Attendance
                    </span>
                  </div>
                  <p className="text-gray-600 dark:text-emerald-100/80 line-clamp-2">{rep.teacherComment}</p>
                  <button
                    type="button"
                    onClick={() => setPrintReportModal(rep)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 text-white font-bold text-xs"
                  >
                    View & Print PDF Report
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Safe Parent <-> Teacher Messaging & Academy Reminders */}
      {activeTab === "messages" && (
        <div className="space-y-6 animate-fadeIn">
          <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-4">
            <div className="border-b border-gray-100 dark:border-emerald-900 pb-3">
              <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-brand-emerald" />
                <span>Parent ↔ Teacher Portal Messaging (Admin Moderated &amp; Logged)</span>
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                For child safeguarding, all messages between parents/guardians and teachers stay inside the academy portal and are visible to Administration.
              </p>
            </div>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {portalMessages.length === 0 ? (
                <p className="py-6 text-center text-xs text-gray-500">No messages with teacher yet.</p>
              ) : (
                portalMessages.map((pm) => (
                  <div
                    key={pm.id}
                    className={`p-3.5 rounded-2xl text-xs space-y-1 border ${
                      pm.senderRole === "parent"
                        ? "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 ml-4"
                        : "bg-gray-50 dark:bg-[#081d16] border-gray-200 dark:border-emerald-900 mr-4"
                    }`}
                  >
                    <div className="flex justify-between font-bold text-[11px]">
                      <span>{pm.senderName} ({pm.senderRole})</span>
                      <span className="text-gray-400">{pm.createdAt?.slice(0, 10)}</span>
                    </div>
                    <p className="text-gray-800 dark:text-gray-200 leading-relaxed">{pm.message}</p>
                  </div>
                ))
              )}
            </div>
            {!isDemoSession && !isAdminPreview ? (
              <form onSubmit={handleSendPortalMessage} className="flex gap-2 pt-2 border-t border-gray-100 dark:border-emerald-900">
                <input
                  type="text"
                  value={newMessageText}
                  onChange={(e) => setNewMessageText(e.target.value)}
                  placeholder="Write a message to your assigned teacher..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !newMessageText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingMsg ? "Sending..." : "Send"}</span>
                </button>
              </form>
            ) : (
              <div className="pt-2 border-t border-gray-100 dark:border-emerald-900 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Demo Showcase is read-only — sending new portal messages is disabled.
              </div>
            )}
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-4">
            <div className="border-b border-gray-100 dark:border-emerald-900 pb-3">
              <h3 className="font-serif text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-brand-emerald" />
                <span>Reminders &amp; Notices from Academy</span>
              </h3>
            </div>
            {academyMessages.length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-500">No reminders received yet.</p>
            ) : (
              <div className="space-y-3">
                {academyMessages.map((msg) => (
                  <div key={msg.id} className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-900 dark:text-white">{msg.title}</span>
                      <span className="text-[10px] text-gray-400">{msg.sentAt?.slice(0, 10)}</span>
                    </div>
                    <p className="text-gray-700 dark:text-emerald-100/90 leading-relaxed">{msg.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Tuition & Fees */}
      {activeTab === "fees" && (
        <div className="space-y-6 animate-fadeIn">
          <div className="p-6 rounded-3xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-emerald-900 pb-4">
              <div>
                <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-brand-emerald" />
                  <span>Tuition Fee Invoices & Payment (ماہانہ فیس ریکارڈ)</span>
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  ماہانہ فیس کی رسید اپلوڈ کریں اور ادائیگی کا سٹیٹس چیک کریں۔
                </p>
              </div>
              {!isDemoSession && !isAdminPreview ? (
                <button
                  onClick={() => setFeeModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Payment Proof</span>
                </button>
              ) : (
                <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 font-bold text-[11px]">
                  Demo View (Read-Only)
                </span>
              )}
            </div>

            {/* Payment Details Card */}
            <div className="p-5 rounded-2xl bg-brand-cream/60 dark:bg-emerald-950/40 border border-brand-border/60 text-xs space-y-3">
              <h3 className="font-bold text-sm text-brand-deep dark:text-brand-gold">
                Academy Payment Methods (ادائیگی کے طریقے)
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                برطانیہ، امریکہ، کینیڈا، پاکستان اور خلیجی ممالک سے فیس کی ادائیگی <strong>Wise, Bank Transfer, PayPal</strong> یا براہ راست اکاؤنٹ کے ذریعے کی جا سکتی ہے۔ فیس جمع کروانے کے بعد اس کی رسید یہاں اپلوڈ کر دیں۔
              </p>
              <div className="flex items-center gap-4 text-[11px] font-semibold text-brand-emerald dark:text-brand-gold">
                <span>✓ Wise Transfer Accepted</span>
                <span>✓ International Bank IBAN</span>
                <span>✓ PayPal / Remittance</span>
              </div>
            </div>

            {/* Fee Invoices List */}
            {feeRecords.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-500">
                No fee invoices currently recorded. You can upload your payment receipt using the button above.
              </div>
            ) : (
              <div className="space-y-3">
                {feeRecords.map((fee) => (
                  <div
                    key={fee.id}
                    className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-100 dark:border-emerald-900 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-sm text-gray-900 dark:text-white block">
                        {fee.month}
                      </span>
                      <span className="text-gray-500">
                        Amount: {fee.amount} ({fee.currency})
                      </span>
                      {fee.notes && <p className="text-[11px] text-gray-400 mt-1">{fee.notes}</p>}
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                          fee.status === "paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : fee.status === "verifying"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {fee.status === "paid" ? "Paid ✓" : fee.status === "verifying" ? "Under Verification" : fee.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReceiptModalFee(fee)}
                        className="px-2.5 py-1 rounded-lg border border-gray-300 dark:border-emerald-700 font-bold text-[11px] hover:bg-gray-100 dark:hover:bg-emerald-900/40"
                      >
                        {fee.status === "paid" || fee.status === "waived" ? "Receipt" : "Invoice"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Interactive Quran & Qaida Reader */}
      {activeTab === "reader" && (
        <div className="space-y-4 animate-fadeIn">
          <DigitalQuranReader />
        </div>
      )}

      {/* Leave Request Modal */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-200 dark:border-emerald-800 text-xs">
            <h3 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
              Request Leave / Reschedule (رخصت یا وقت تبدیلی)
            </h3>
            {leaveError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-semibold">
                {leaveError}
              </div>
            )}
            <form onSubmit={handleSubmitLeave} className="space-y-3">
              <div>
                <label className="font-semibold block mb-1">درخواست کی قسم (Request Type)</label>
                <select
                  value={leaveForm.type}
                  onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                >
                  <option value="absence">Absence Notice (پیشگی غیر حاضری کی اطلاع)</option>
                  <option value="leave">Leave Request (چھٹی کی درخواست)</option>
                  <option value="reschedule">Reschedule Class (کلاس کے وقت میں تبدیلی)</option>
                  <option value="teacher_change">Request Teacher Change (استاد کی تبدیلی کی درخواست)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">تاریخ (Date)</label>
                <input
                  type="date"
                  required
                  value={leaveForm.date}
                  onChange={(e) => setLeaveForm({ ...leaveForm, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              {leaveForm.type === "reschedule" && (
                <div>
                  <label className="font-semibold block mb-1">مطلوبہ نیا وقت (Preferred New Time)</label>
                  <input
                    type="text"
                    placeholder="e.g. 06:00 PM (Tomorrow)"
                    value={leaveForm.preferredNewTime}
                    onChange={(e) => setLeaveForm({ ...leaveForm, preferredNewTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
              )}

              <div>
                <label className="font-semibold block mb-1">
                  {leaveForm.type === "teacher_change"
                    ? "Notes (Optional — no reason required)"
                    : "وجہ / تفصیل (Reason)"}
                </label>
                <textarea
                  required={leaveForm.type !== "teacher_change"}
                  rows={3}
                  placeholder={
                    leaveForm.type === "teacher_change"
                      ? "Optional preference (male/female teacher, timing, language)..."
                      : "سکول امتحان، بیماری یا سفر کی وجہ بیان کریں..."
                  }
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-emerald-900">
                <button
                  type="button"
                  onClick={() => setLeaveModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="px-5 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold"
                >
                  {submittingLeave ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fee Proof Modal */}
      {feeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-200 dark:border-emerald-800 text-xs">
            <h3 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
              Upload Fee Receipt (فیس کی رسید جمع کروائیں)
            </h3>
            <form onSubmit={handleSubmitFeeProof} className="space-y-3">
              <div>
                <label className="font-semibold block mb-1">مہینہ (Month)</label>
                <input
                  type="text"
                  required
                  value={feeForm.month}
                  onChange={(e) => setFeeForm({ ...feeForm, month: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">ادا شدہ رقم (Amount Paid)</label>
                <input
                  type="text"
                  required
                  value={feeForm.amount}
                  onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">ٹرانزیکشن ریفرنس / رسید لنک (Transaction Ref / Receipt URL)</label>
                <input
                  type="text"
                  placeholder="e.g. Bank Ref #12345 or Image Link"
                  value={feeForm.receiptUrl}
                  onChange={(e) => setFeeForm({ ...feeForm, receiptUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">اضافی تفصیل (Notes)</label>
                <textarea
                  rows={2}
                  placeholder="بینک کا نام یا ٹرانسفر کا طریقہ..."
                  value={feeForm.notes}
                  onChange={(e) => setFeeForm({ ...feeForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-emerald-900">
                <button
                  type="button"
                  onClick={() => setFeeModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingFee}
                  className="px-5 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold"
                >
                  {submittingFee ? "Submitting..." : "Submit Receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Certificate Modal */}
      <CertificateModal
        open={certModalOpen}
        onClose={() => {
          setCertModalOpen(false);
          setSelectedCert(null);
        }}
        studentName={student.fullName}
        courseName={selectedCert?.courseName || student.selectedCourse}
        completionDate={selectedCert?.issueDate}
        certificateId={selectedCert?.certificateId}
      />

      <FeeReceiptModal fee={receiptModalFee} onClose={() => setReceiptModalFee(null)} />
      <ParentReportPrintModal report={printReportModal} onClose={() => setPrintReportModal(null)} />

      {/* Change Password Modal (Forced on First Login or User Triggered) */}
      <PortalChangePasswordModal
        open={mustForcePasswordChange || changePassOpen}
        forced={mustForcePasswordChange}
        role="student"
        onClose={() => setChangePassOpen(false)}
        onSuccess={async () => {
          setChangePassOpen(false);
          await checkAuth();
        }}
      />
    </div>
  );
}

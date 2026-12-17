import type { StudentRecord, TeacherAvailabilitySlot, FeeRecord } from "@/types";

const DAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export const WEEKDAY_KEYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Normalize free-text weekday variants ("Monday", "Mon") into 3-letter WEEKDAY_KEYS. */
export function normalizeWeekday(raw: string): string | null {
  const s = (raw || "").trim().toLowerCase();
  if (!s) return null;
  if (s.startsWith("mon")) return "Mon";
  if (s.startsWith("tue")) return "Tue";
  if (s.startsWith("wed")) return "Wed";
  if (s.startsWith("thu")) return "Thu";
  if (s.startsWith("fri")) return "Fri";
  if (s.startsWith("sat")) return "Sat";
  if (s.startsWith("sun")) return "Sun";
  return null;
}

/** Parse either "17:00" or "05:00 PM" into 24-hour "HH:mm". */
export function normalizeTo24h(timeStr?: string): string {
  if (!timeStr) return "17:00";
  const cleaned = timeStr.trim();
  const m24 = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const h = Math.min(23, Math.max(0, Number(m24[1])));
    const min = Math.min(59, Math.max(0, Number(m24[2])));
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }
  const m12 = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2]);
    const period = m12[3].toUpperCase();
    if (period === "PM" && h < 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }
  return "17:00";
}

export function format24hTo12h(time24?: string): string {
  const norm = normalizeTo24h(time24);
  const [hStr, mStr] = norm.split(":");
  const h = Number(hStr);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${mStr} ${period}`;
}

export function timeToMinutes(timeStr?: string): number {
  const norm = normalizeTo24h(timeStr);
  const [h, m] = norm.split(":").map(Number);
  return h * 60 + m;
}

export function extractStudentSchedule(student: StudentRecord): {
  weekdays: string[];
  startTime: string;
  durationMinutes: number;
  timezone: string;
} {
  let weekdays: string[] = [];
  if (Array.isArray(student.weekdays) && student.weekdays.length > 0) {
    weekdays = student.weekdays.map(normalizeWeekday).filter(Boolean) as string[];
  } else if (student.classDays) {
    weekdays = student.classDays
      .split(/[,&/]+/)
      .map((d) => normalizeWeekday(d))
      .filter(Boolean) as string[];
  }
  if (weekdays.length === 0) {
    weekdays = ["Mon", "Wed", "Fri"];
  }
  const startTime = student.startTime
    ? normalizeTo24h(student.startTime)
    : student.classTime
    ? normalizeTo24h(student.classTime)
    : "17:00";

  let durationMinutes = Number(student.durationMinutes || 0);
  if (!durationMinutes && student.classDuration) {
    const numMatch = student.classDuration.match(/\d+/);
    durationMinutes = numMatch ? Number(numMatch[0]) : 30;
  }
  if (![30, 45, 60].includes(durationMinutes)) {
    durationMinutes = durationMinutes > 0 ? durationMinutes : 30;
  }

  return {
    weekdays: Array.from(new Set(weekdays)),
    startTime,
    durationMinutes,
    timezone: student.timeZone || "Asia/Karachi",
  };
}

/** Generate half-hour time options from 06:00 to 23:30. */
export function getHalfHourTimeOptions(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  for (let h = 6; h < 24; h++) {
    for (const m of [0, 30]) {
      const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      out.push({ value, label: format24hTo12h(value) });
    }
  }
  return out;
}

export interface ScheduleClash {
  teacherId: string;
  teacherName: string;
  day: string;
  studentA: { id: string; name: string; startTime: string; durationMinutes: number };
  studentB: { id: string; name: string; startTime: string; durationMinutes: number };
}

/**
 * Convert a wall-clock weekday + HH:mm in sourceTz into a normalized UTC minute-of-week
 * (0..10079) using a reference week (Jan 4-10, 2027, where Jan 4 is Monday) so clash
 * detection catches teachers with students across different parent timezones.
 */
function toUtcMinuteOfWeek(dayKey: string, startTime: string, timezone: string): number {
  const dayOffsetFromMon = WEEKDAY_KEYS.indexOf(dayKey as any);
  const baseDate = new Date(Date.UTC(2027, 0, 4 + Math.max(0, dayOffsetFromMon), 12, 0, 0));
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "Asia/Karachi",
      timeZoneName: "shortOffset",
    }).formatToParts(baseDate);
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value || "GMT+0";
    const m = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    let offsetMins = 0;
    if (m) {
      const sign = m[1] === "-" ? -1 : 1;
      offsetMins = sign * (Number(m[2]) * 60 + Number(m[3] || 0));
    }
    const localWeekMins = Math.max(0, dayOffsetFromMon) * 1440 + timeToMinutes(startTime);
    const utcMins = (localWeekMins - offsetMins + 10080) % 10080;
    return utcMins;
  } catch {
    return Math.max(0, dayOffsetFromMon) * 1440 + timeToMinutes(startTime);
  }
}

export function detectTeacherScheduleClashes(students: StudentRecord[]): ScheduleClash[] {
  const activeStudents = students.filter((s) => s.status === "Active" && s.assignedTeacherId);
  const clashes: ScheduleClash[] = [];

  for (let i = 0; i < activeStudents.length; i++) {
    for (let j = i + 1; j < activeStudents.length; j++) {
      const a = activeStudents[i];
      const b = activeStudents[j];
      if (!a.assignedTeacherId || a.assignedTeacherId !== b.assignedTeacherId) continue;

      const schA = extractStudentSchedule(a);
      const schB = extractStudentSchedule(b);

      for (const dA of schA.weekdays) {
        const startA = toUtcMinuteOfWeek(dA, schA.startTime, schA.timezone);
        const endA = startA + schA.durationMinutes;

        for (const dB of schB.weekdays) {
          const startB = toUtcMinuteOfWeek(dB, schB.startTime, schB.timezone);
          const endB = startB + schB.durationMinutes;

          // Check interval overlap (including wraparound safety)
          const overlaps =
            (startA < endB && endA > startB) ||
            (startA + 10080 < endB && endA + 10080 > startB) ||
            (startA < endB + 10080 && endA > startB + 10080);

          if (overlaps) {
            clashes.push({
              teacherId: a.assignedTeacherId,
              teacherName: a.assignedTeacherName || "Assigned Teacher",
              day: dA === dB ? dA : `${dA}/${dB}`,
              studentA: {
                id: a.id,
                name: a.fullName,
                startTime: schA.startTime,
                durationMinutes: schA.durationMinutes,
              },
              studentB: {
                id: b.id,
                name: b.fullName,
                startTime: schB.startTime,
                durationMinutes: schB.durationMinutes,
              },
            });
          }
        }
      }
    }
  }
  return clashes;
}

/**
 * Compute next upcoming class date/time label for a student using the student's configured timezone.
 */
export function getNextClassSummary(student: StudentRecord): {
  nextDayLabel: string;
  time12h: string;
  durationMinutes: number;
  timezone: string;
  isToday: boolean;
} {
  const sch = extractStudentSchedule(student);
  let todayIdx = new Date().getDay();
  try {
    const wkShort = new Intl.DateTimeFormat("en-US", {
      timeZone: sch.timezone || "Asia/Karachi",
      weekday: "short",
    }).format(new Date());
    const normalized = normalizeWeekday(wkShort);
    if (normalized && normalized in DAY_INDEX) {
      todayIdx = DAY_INDEX[normalized];
    }
  } catch {
    // fallback to host day if timezone invalid
  }

  let minOffset = 8;
  let chosenKey = sch.weekdays[0] || "Mon";
  for (const key of sch.weekdays) {
    const targetIdx = DAY_INDEX[key] ?? 1;
    const offset = (targetIdx - todayIdx + 7) % 7;
    if (offset < minOffset) {
      minOffset = offset;
      chosenKey = key;
    }
  }

  const nextDayLabel = minOffset === 0 ? `Today (${chosenKey})` : minOffset === 1 ? `Tomorrow (${chosenKey})` : chosenKey;
  return {
    nextDayLabel,
    time12h: format24hTo12h(sch.startTime),
    durationMinutes: sch.durationMinutes,
    timezone: sch.timezone,
    isToday: minOffset === 0,
  };
}

function getFixedTimezoneOffsetMinutes(timezone: string): number {
  // Deterministic reference instant avoids SSR vs client hydration drift
  const refDate = new Date(Date.UTC(2026, 0, 15, 12, 0, 0));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone || "UTC",
    timeZoneName: "shortOffset",
  }).formatToParts(refDate);
  const tzPart = parts.find((p) => p.type === "timeZoneName")?.value || "GMT+0";
  const m = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3] || 0));
}

/**
 * Deterministic conversion of HH:mm from sourceTz to targetTz formatted as 12h string.
 */
export function convertTimeBetweenTimezones(
  time24: string,
  sourceTz: string,
  targetTz: string
): string {
  try {
    const mins = timeToMinutes(time24);
    const srcOffset = getFixedTimezoneOffsetMinutes(sourceTz);
    const dstOffset = getFixedTimezoneOffsetMinutes(targetTz);
    const targetMins = ((mins - srcOffset + dstOffset) % 1440 + 1440) % 1440;
    const h = Math.floor(targetMins / 60);
    const m = targetMins % 60;
    return format24hTo12h(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  } catch {
    return format24hTo12h(time24);
  }
}

/**
 * Compute teacher availability slots in 30-min increments for trial date + parent timezone.
 */
export function generateAvailableSlotsForDate(
  dateStr: string,
  teachers: { availabilitySlots?: TeacherAvailabilitySlot[]; timezone?: string; status?: string; active?: boolean }[],
  parentTimezone: string
): { value: string; label: string }[] {
  const dateObj = new Date(`${dateStr}T12:00:00Z`);
  if (isNaN(dateObj.getTime())) return [];
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayKey = weekdayNames[dateObj.getUTCDay()];

  const publishedTeachers = teachers.filter((t) => t.status === "published");
  const slotLabels = new Map<string, string>();

  for (const t of publishedTeachers) {
    const tTz = t.timezone || "Asia/Karachi";
    const slots = (t.availabilitySlots || []).filter((s) => s.day === dayKey);
    for (const s of slots) {
      const startM = timeToMinutes(s.startTime);
      const endM = timeToMinutes(s.endTime);
      for (let m = startM; m + 30 <= endM; m += 30) {
        const hh = String(Math.floor(m / 60)).padStart(2, "0");
        const mm = String(m % 60).padStart(2, "0");
        const local24 = `${hh}:${mm}`;
        const converted = convertTimeBetweenTimezones(local24, tTz, parentTimezone);
        if (!slotLabels.has(converted)) {
          slotLabels.set(converted, converted);
        }
      }
    }
  }

  if (slotLabels.size === 0) {
    // Fallback standard studio hours (9 AM - 9 PM parent timezone) if no structured slots matched yet
    const defaults = [
      "09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
      "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM",
      "06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM",
    ];
    return defaults.map((label) => ({ value: label, label }));
  }

  return Array.from(slotLabels.keys()).map((label) => ({ value: label, label }));
}

export function getDateIsoInTimeZone(date: Date = new Date(), timeZone = "Asia/Karachi"): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "Asia/Karachi" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getMonthIsoInTimeZone(date: Date = new Date(), timeZone = "Asia/Karachi"): string {
  return getDateIsoInTimeZone(date, timeZone).slice(0, 7);
}

export function getWeekdayInTimeZone(date: Date = new Date(), timeZone = "Asia/Karachi"): string {
  try {
    const wk = new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone || "Asia/Karachi",
      weekday: "short",
    }).format(date);
    return normalizeWeekday(wk) || "Mon";
  } catch {
    return "Mon";
  }
}

export function getSiblingDiscountPct(
  siblingCount: number,
  settings?: { siblingDiscount2Pct?: number; siblingDiscount3PlusPct?: number } | null
): number {
  const twoPct = typeof settings?.siblingDiscount2Pct === "number" ? settings.siblingDiscount2Pct : 10;
  const threePct = typeof settings?.siblingDiscount3PlusPct === "number" ? settings.siblingDiscount3PlusPct : 15;
  if (siblingCount >= 3) return Math.max(0, Math.min(100, threePct));
  if (siblingCount === 2) return Math.max(0, Math.min(100, twoPct));
  return 0;
}

export function computeNetFee(
  grossAmount: number,
  siblingDiscountPct = 0,
  flatDiscount = 0
): number {
  const pctDiscount = (grossAmount * Math.max(0, Math.min(100, siblingDiscountPct))) / 100;
  return Math.max(0, Math.round((grossAmount - pctDiscount - Math.max(0, flatDiscount)) * 100) / 100);
}

/** Auto-resolve overdue status when today > dueDate and status is 'due' in academy timezone. */
export function resolveEffectiveFeeStatus(fee: FeeRecord, academyTimezone = "Asia/Karachi"): FeeRecord["status"] {
  if (fee.status === "due" && fee.dueDate) {
    let today = new Date().toISOString().slice(0, 10);
    try {
      today = new Intl.DateTimeFormat("en-CA", { timeZone: academyTimezone }).format(new Date());
    } catch {}
    if (today > fee.dueDate) {
      return "overdue";
    }
  }
  return fee.status;
}

export function parseNumericFee(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  const cleaned = String(raw ?? "").replace(/[^0-9.]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function formatReceiptNumber(monthStr: string, feeId: string, academyTimezone = "Asia/Karachi"): string {
  const cleanMonth = (monthStr || getMonthIsoInTimeZone(new Date(), academyTimezone)).replace(/[^0-9]/g, "").slice(0, 6) || "202612";
  const suffix = (feeId || "0001").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase();
  return `REC-${cleanMonth}-${suffix}`;
}

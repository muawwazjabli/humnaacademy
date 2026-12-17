import { TeacherProfile } from "@/types";

export const TEACHER_PROFILES: TeacherProfile[] = [
  {
    id: "teacher-male-placeholder-1",
    name: "Sample Teacher — Qari Ahmad (Sample)",
    gender: "Male",
    title: "Senior Quran & Tajweed Instructor",
    bio: "Sample teacher profile demonstrating qualifications and teaching focus. Replace with your verified teacher profile from Admin > Teachers.",
    qualifications: [
      "Shahadat-ul-Alimiyyah / Islamic Studies Graduate",
      "Hafiz-ul-Quran with Tajweed Ijazah",
      "Online One-to-One Pedagogy Experience"
    ],
    experienceYears: "5+ Years Teaching Online",
    specialization: ["Nazra Quran", "Tajweed Rules", "Hifz Supervision", "Tafseer Basics"],
    languages: ["English", "Urdu", "Arabic"],
    availability: "Flexible time zones (UK, US, Canada, Pakistan, Gulf)",
    isPlaceholder: true,
    isSample: true,
    status: "published",
    published: true,
  },
  {
    id: "teacher-female-placeholder-2",
    name: "Sample Teacher — Ustazah Maryam (Sample)",
    gender: "Female",
    title: "Senior Quran & Tajweed Instructress",
    bio: "Sample teacher profile illustrating dedicated female instruction for sisters, girls, and children. Replace with your own female teacher in Admin > Teachers.",
    qualifications: [
      "Alimah Course Graduate",
      "Hafiza-ul-Quran with Tajweed Certification",
      "Specialist in Early Childhood Quranic Foundation"
    ],
    experienceYears: "4+ Years Teaching Online",
    specialization: ["Noorani Qaida", "Nazra for Children", "Tajweed for Sisters", "Islamic Studies"],
    languages: ["English", "Urdu"],
    availability: "Morning and evening international time slots",
    isPlaceholder: true,
    isSample: true,
    status: "published",
    published: true,
  },
  {
    id: "teacher-hifz-placeholder-3",
    name: "Sample Teacher — Hafiz Bilal (Sample)",
    gender: "Male",
    title: "Lead Quran Memorization (Hifz) Mentor",
    bio: "Sample teacher profile focused on structured daily Sabaq, Sabqi, and Manzil revision. Replace with your own instructor profile in Admin.",
    qualifications: [
      "Hafiz with Continuous Sanad",
      "Qira'at & Tajweed Specialization"
    ],
    experienceYears: "7+ Years Memorization Mentorship",
    specialization: ["Hifz-ul-Quran", "Daur & Manzil Revision", "Advanced Tajweed"],
    languages: ["English", "Urdu", "Arabic"],
    availability: "Early morning & weekend tracks",
    isPlaceholder: true,
    isSample: true,
    status: "published",
    published: true,
  }
];

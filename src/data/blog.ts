import { BlogPost } from "@/types";

/**
 * Starter Content Pack (C14):
 * All 7 articles ship as status: "draft" on a fresh template install so a new academy operator
 * reviews, customizes author names, and clicks "Publish" in Admin → Blogs.
 * At least one starter article demonstrates a clean Markdown table and image embed.
 */
export const BLOG_POSTS: BlogPost[] = [
  {
    id: "blog-1",
    slug: "how-to-start-learning-quran",
    title: "How to Start Learning Quran: A Comprehensive Roadmap for Beginners",
    excerpt:
      "Starting your Quranic journey can feel overwhelming. Here is a clear, step-by-step roadmap from letter recognition to fluent recitation.",
    metaTitle: "How to Start Learning Quran Online — Step-by-Step Beginner Guide",
    metaDescription:
      "Learn how to start reading the Quran from scratch: Arabic alphabet phonetics, Harakat vowels, Murakkabat, and finding a dedicated 1-on-1 online tutor.",
    category: "Beginner Guide",
    featuredImage: "/og-image.jpg",
    author: {
      name: "Academic Curriculum Team",
      role: "Quranic Studies Department",
    },
    publishedAt: "Starter Guide",
    readTime: "6 min read",
    draftNotice: "Starter template draft — review and publish from Admin → Blogs.",
    status: "draft",
    tags: ["Quran Reading", "Beginner", "Noorani Qaida"],
    content: `
![Online Quran Learning Roadmap](/og-image.jpg)

### Starting with the Right Intention (Niyyah)
Every sacred journey begins with sincerity. The Prophet Muhammad (peace be upon him) said: *"The best among you are those who learn the Quran and teach it."* (Sahih al-Bukhari).

### Recommended Learning Progression

| Stage | Focus Area | Typical Pace | Goal |
| :--- | :--- | :--- | :--- |
| Stage 1 | Arabic Letters & Makharij | Weeks 1–4 | Clear pronunciation of all 29 letters |
| Stage 2 | Harakat, Sukoon & Madd | Weeks 5–10 | Reading joined words fluently |
| Stage 3 | Nazra Quran Reading | Months 3–9 | Steady fluent recitation with basics |
| Stage 4 | Applied Tajweed | Ongoing | Polished recitation with rules |

### Step 1: Master the Arabic Alphabets & Phonetics
Begin with a structured primer such as **Noorani Qaida** or **Madani Qaida**. Articulating letters cleanly from the throat, tongue, and lips (*Makharij*) builds lifelong accuracy.

### Step 2: Grasp Short and Long Vowels (Harakat & Mudood)
- **Fathah (Zabar):** Short 'a' sound.
- **Kasrah (Zair):** Short 'i' sound.
- **Dammah (Pesh):** Short 'u' sound.

### Step 3: Live Teacher Feedback (Talaqqi)
Quranic recitation is an oral tradition. Having an attentive teacher correct mistakes immediately prevents habits from solidifying.
    `,
  },
  {
    id: "blog-2",
    slug: "benefits-of-learning-tajweed",
    title: "The Transformative Spiritual and Linguistic Benefits of Learning Tajweed",
    excerpt:
      "Discover why studying Tajweed is essential for preserving the meaning of Allah's revelation and elevating your prayer experience.",
    metaTitle: "Why Learn Tajweed? Spiritual & Linguistic Benefits for Quran Readers",
    metaDescription:
      "Understand the science of Tajweed, Makharij accuracy, preventing major recitation mistakes (Lahn Jali), and bringing serenity to daily Salah.",
    category: "Tajweed & Recitation",
    author: {
      name: "Academic Curriculum Team",
      role: "Tajweed Department",
    },
    publishedAt: "Starter Guide",
    readTime: "7 min read",
    draftNotice: "Starter template draft — review and publish from Admin → Blogs.",
    status: "draft",
    tags: ["Tajweed", "Quran Recitation", "Salah"],
    content: `
### What is Tajweed?
Linguistically, *Tajweed* means to improve and make proficient. In Quranic sciences, it means giving each Arabic letter its rightful point of articulation (*Makhraj*) and intrinsic attributes (*Sifah*).

### Core Nun Sakinah & Tanween Rules Summary

| Rule | Meaning | Arabic Letters | Example Note |
| :--- | :--- | :--- | :--- |
| Izhar | Clear pronunciation | ء هـ ع ح غ خ | Pronounce without extra nasalization |
| Idgham | Merging | ي ر م ل و ن | Merged into following letter |
| Iqlab | Conversion | ب | Nun sound changes gently to Meem |
| Ikhfa | Partial hiding | Remaining 15 letters | Soft nasalized transition |

### 1. Preserving Divine Meaning
Even small phonetic shifts alter Arabic words — confusing **Qaf (ق)** with **Kaf (ك)** turns *Qalb* (heart) into *Kalb* (dog). Tajweed protects meaning cleanly.

### 2. Elevating Daily Prayer (Salah)
> *“And recite the Quran with measured recitation (Tarteela).”* (Surah Al-Muzzammil 73:4)
    `,
  },
  {
    id: "blog-3",
    slug: "quran-memorization-tips",
    title: "Practical Quran Memorization (Hifz) Tips for Children and Working Adults",
    excerpt:
      "Proven strategies for building memory retention, structuring daily Sabaq, and preventing forgetfulness.",
    metaTitle: "Effective Hifz Tips — Daily Sabaq, Sabqi & Manzil Revision Strategy",
    metaDescription:
      "Practical Quran memorization schedule for kids and adults using the classical Sabaq, Sabqi, and Manzil structure with consistent daily revision.",
    category: "Hifz Guide",
    author: {
      name: "Academic Curriculum Team",
      role: "Hifz Department",
    },
    publishedAt: "Starter Guide",
    readTime: "8 min read",
    draftNotice: "Starter template draft — review and publish from Admin → Blogs.",
    status: "draft",
    tags: ["Hifz", "Memorization", "Revision"],
    content: `
### The Classical Three-Fold Memorization Structure
1. **Sabaq (New Lesson):** Today's new lines or half-page.
2. **Sabqi (Recent Revision):** Past 7–14 days of memorized pages.
3. **Manzil (Cumulative Revision):** Rotating Juz portion reviewed daily.

### Tip 1: Always Use One Standard Mus'haf Layout
Keep the exact same 15-line or 16-line Mus'haf print so visual page recall strengthens retention.

### Tip 2: Listen Before Memorizing
Listen 5–10 times to a slow, clear reciter such as Sheikh Mahmoud Khalil Al-Husary before reciting from memory.
    `,
  },
  {
    id: "blog-4",
    slug: "how-parents-can-support-childrens-quran-learning",
    title: "How Parents Can Support Their Children's Online Quran Learning at Home",
    excerpt:
      "Actionable ways parents can encourage enthusiasm, establish focused study spaces, and partner effectively with online teachers.",
    metaTitle: "How Parents Support Kids' Online Quran Classes at Home",
    metaDescription:
      "Practical home study routines, distraction-free setup tips, milestone rewards, and teacher communication habits for Muslim parents.",
    category: "Parenting & Education",
    author: {
      name: "Academic Curriculum Team",
      role: "Family Engagement Lead",
    },
    publishedAt: "Starter Guide",
    readTime: "5 min read",
    draftNotice: "Starter template draft — review and publish from Admin → Blogs.",
    status: "draft",
    tags: ["Parenting", "Kids Learning", "Home Routine"],
    content: `
### Creating an Inspiring Home Atmosphere
- **Dedicated Quiet Corner:** Seat the child at a tidy table with good lighting and headphones, away from TVs and toys.
- **Punctuality:** Join 2 minutes early with Wudu and Mus'haf open.
- **Daily Micro-Homework:** Spend 5 minutes reviewing the teacher's Sabaq note together every evening.
    `,
  },
  {
    id: "blog-5",
    slug: "daily-duas-and-their-meanings",
    title: "Daily Duas and Their Meanings: Transforming Everyday Routines into Worship",
    excerpt:
      "Learn how simple Sunnah supplications bring mindfulness, protection, and barakah into everyday life.",
    metaTitle: "Essential Daily Sunnah Duas & Meanings for Muslim Families",
    metaDescription:
      "Authentic Sunnah supplications for waking up, leaving home, eating, and evening protection with English meanings.",
    category: "Supplications & Adhkar",
    author: {
      name: "Academic Curriculum Team",
      role: "Islamic Studies Team",
    },
    publishedAt: "Starter Guide",
    readTime: "6 min read",
    draftNotice: "Starter template draft — review and publish from Admin → Blogs.",
    status: "draft",
    tags: ["Duas", "Sunnah", "Adhkar"],
    content: `
### Essential Daily Supplications for Families
1. **Before Studying:** *"Rabbi zidni 'ilma"* — My Lord, increase me in knowledge.
2. **Upon Waking:** *"Alhamdu lillahil-ladhi ahyana ba'da ma amatana wa ilayhin-nushoor."*
3. **Leaving Home:** *"Bismillahi tawakkaltu 'alallahi, wa la hawla wa la quwwata illa billah."*
    `,
  },
  {
    id: "blog-6",
    slug: "beginners-guide-to-quran-reading",
    title: "Beginner's Guide to Quran Reading: Moving from Letters to Words",
    excerpt:
      "A practical breakdown for anyone learning to read Arabic script from scratch.",
    metaTitle: "Beginner's Guide to Reading Arabic Quranic Script — Letters to Words",
    metaDescription:
      "Step-by-step introduction to reading Quranic Arabic: right-to-left script, Harakat short vowels, Sukoon, and Tashdeed.",
    category: "Foundation & Nazra",
    author: {
      name: "Academic Curriculum Team",
      role: "Quranic Studies Department",
    },
    publishedAt: "Starter Guide",
    readTime: "5 min read",
    draftNotice: "Starter template draft — review and publish from Admin → Blogs.",
    status: "draft",
    tags: ["Quran Reading", "Arabic Script", "Nazra"],
    content: `
### Key Stages from Beginner to Reader
1. Recognizing the 29 Arabic letters cleanly.
2. Identifying connected letter forms (initial, medial, final).
3. Blending short vowels (Zabar, Zair, Pesh), Sukoon, and Tashdeed.
4. Reading smoothly line by line with Tajweed awareness.
    `,
  },
  {
    id: "blog-7",
    slug: "choosing-right-qaida-for-your-child",
    title: "Noorani vs. Madani vs. Baghdadi Qaida: Which Primer Fits Your Child?",
    excerpt:
      "Compare the leading Quranic starter primers so parents can choose the smoothest entry point for young learners.",
    metaTitle: "Noorani vs Madani vs Baghdadi Qaida — Parent Comparison Guide",
    metaDescription:
      "Understand the differences between Noorani, Madani, Rahmani, and Baghdadi Qaida primers for children starting Quran classes online.",
    category: "Beginner Guide",
    author: {
      name: "Academic Curriculum Team",
      role: "Early Years Curriculum",
    },
    publishedAt: "Starter Guide",
    readTime: "5 min read",
    draftNotice: "Starter template draft — review and publish from Admin → Blogs.",
    status: "draft",
    tags: ["Noorani Qaida", "Madani Qaida", "Kids Quran"],
    content: `
### Quick Qaida Comparison for Parents

| Primer | Style & Structure | Best Suited For |
| :--- | :--- | :--- |
| Noorani Qaida | Classic Indian/Pakistani phonetic drills | Ages 5+ & families familiar with traditional recitation |
| Madani Qaida | Color-coded visual rules with modern pacing | Visual learners starting between ages 4–10 |
| Baghdadi Qaida | Gradual syllable & word building | Young learners & non-Arabic adult beginners |

Ask our coordinator during your free trial session — the tutor recommends the best match after hearing your child read!
    `,
  },
];

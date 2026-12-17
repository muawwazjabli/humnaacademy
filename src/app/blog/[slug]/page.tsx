import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, ArrowLeft } from "lucide-react";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

async function findBlog(slug: string) {
  const bundle = await fetchPublicSiteBundle();
  let normalized = slug;
  try {
    normalized = decodeURIComponent(slug);
  } catch {}
  const target = normalized.trim().toLowerCase();
  const post = bundle.blogs.find((p) => String(p.slug || "").trim().toLowerCase() === target) || null;
  return { post, allBlogs: bundle.blogs, settings: bundle.settings };
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const { post, settings } = await findBlog(params.slug);
  if (!post) {
    return { title: "Article Not Found" };
  }
  const academyName = settings?.academyName || "Online Quran Academy";
  const cleanTitle = (post.metaTitle || post.title).replace(/\s*\|\s*Humna Academy(\s*Blog)?$/i, "").trim();
  return {
    title: cleanTitle,
    description: post.metaDescription || post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: cleanTitle,
      description: post.metaDescription || post.excerpt,
      siteName: academyName,
      type: "article",
      publishedTime: post.publishedAt,
      authors: [post.author.name],
    },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const { post, allBlogs, settings } = await findBlog(params.slug);

  if (!post) {
    notFound();
  }

  const academyName = settings?.academyName || "our academy";
  const initials =
    academyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "QA";
  const relatedPosts = allBlogs.filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <article className="py-12 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
      <div>
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-emerald hover:text-brand-deep transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Articles</span>
        </Link>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-brand-emerald text-xs font-semibold border border-emerald-100">
            {post.category}
          </span>
          <span className="text-xs text-gray-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span>{post.readTime}</span>
          </span>
        </div>

        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white tracking-tight leading-tight">
          {post.title}
        </h1>

        <div className="flex items-center justify-between gap-4 py-4 border-y border-gray-100 dark:border-emerald-900 text-xs text-gray-600 dark:text-gray-300">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-brand-deep text-brand-gold flex items-center justify-center font-bold">
              {initials}
            </div>
            <div>
              <span className="font-semibold text-gray-900 dark:text-white block">{post.author.name}</span>
              <span className="text-[11px] text-gray-400">{post.author.role}</span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-gray-400 block text-[11px]">Published</span>
            <span className="font-medium text-gray-800 dark:text-gray-200">{post.publishedAt}</span>
          </div>
        </div>
      </div>

      <div className="prose prose-emerald max-w-none">
        <MarkdownRenderer content={post.content} />
      </div>

      <div className="pt-6 border-t border-gray-100 dark:border-emerald-900 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-gray-500 mr-2">Tags:</span>
        {post.tags.map((tag, idx) => (
          <span
            key={idx}
            className="px-3 py-1 rounded-lg bg-gray-100 dark:bg-emerald-950/60 text-gray-700 dark:text-gray-200 text-xs font-medium"
          >
            #{tag}
          </span>
        ))}
      </div>

      <div className="bg-brand-deep rounded-2xl p-8 text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl border border-brand-gold/30">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="font-serif font-bold text-xl">
            Inspired to learn Quran with personal guidance?
          </h3>
          <p className="text-xs text-brand-cream/80">
            Book a free 30-minute introductory lesson with a certified instructor at {academyName}.
          </p>
        </div>
        <Link
          href="/book-trial"
          className="px-6 py-3 rounded-xl bg-brand-gold hover:bg-brand-goldLight text-brand-deep font-bold text-xs shrink-0 shadow-md"
        >
          Book Free Trial
        </Link>
      </div>

      {relatedPosts.length > 0 && (
        <div className="pt-10 border-t border-gray-100 dark:border-emerald-900 space-y-6">
          <h3 className="font-serif font-bold text-2xl text-gray-900 dark:text-white">
            Related Articles
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedPosts.map((rel) => (
              <Link
                key={rel.slug}
                href={`/blog/${rel.slug}`}
                className="p-5 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900 hover:border-brand-emerald/40 hover:shadow-md transition-all space-y-2 group"
              >
                <span className="text-[11px] font-semibold text-brand-emerald dark:text-brand-gold block">
                  {rel.category}
                </span>
                <h4 className="font-serif font-bold text-sm text-gray-900 dark:text-white group-hover:text-brand-emerald transition-colors line-clamp-2">
                  {rel.title}
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{rel.excerpt}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

"use client";

import React from "react";

/**
 * Clean, XSS-safe Markdown renderer for blog posts and dynamic content.
 * Supports headings (##, ###, ####), blockquotes (>), ordered/unordered lists,
 * bold (**text**), italic (*text*), inline code (`code`), and links ([label](url)).
 */
function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Match **bold**, *italic*, `code`, or [label](https://...)
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-gray-900 dark:text-white">
          {renderInline(token.slice(2, -2))}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {renderInline(token.slice(1, -1))}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-brand-deep dark:text-brand-gold font-mono text-[0.88em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, rawUrl] = linkMatch;
        const safeUrl =
          rawUrl.startsWith("https://") ||
          rawUrl.startsWith("http://") ||
          rawUrl.startsWith("/")
            ? rawUrl
            : "#";
        tokens.push(
          <a
            key={`a-${keyIdx++}`}
            href={safeUrl}
            target={safeUrl.startsWith("http") ? "_blank" : undefined}
            rel={safeUrl.startsWith("http") ? "noopener noreferrer" : undefined}
            className="text-brand-emerald dark:text-brand-gold underline font-semibold hover:text-brand-deep"
          >
            {label}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i++;
      continue;
    }

    // Headings
    if (line.startsWith("#### ")) {
      blocks.push(
        <h4 key={`h4-${blockKey++}`} className="font-serif font-bold text-lg text-gray-900 dark:text-white pt-3">
          {renderInline(line.slice(5))}
        </h4>
      );
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={`h3-${blockKey++}`} className="font-serif font-bold text-xl sm:text-2xl text-gray-900 dark:text-white pt-4 pb-1">
          {renderInline(line.slice(4))}
        </h3>
      );
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={`h2-${blockKey++}`} className="font-serif font-bold text-2xl sm:text-3xl text-gray-900 dark:text-white pt-5 pb-1 border-b border-gray-100 dark:border-emerald-900">
          {renderInline(line.slice(3))}
        </h2>
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${blockKey++}`}
          className="border-l-4 border-brand-gold pl-4 pr-3 py-2.5 italic bg-brand-cream/40 dark:bg-emerald-950/40 rounded-r-xl my-4 text-gray-800 dark:text-gray-200"
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    // Unordered List (- or *)
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${blockKey++}`} className="list-disc pl-6 space-y-2 text-gray-800 dark:text-gray-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered List (1. 2. ...)
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (
        i < lines.length &&
        (/^\d+\.\s+/.test(lines[i].trim()) ||
          (items.length > 0 && lines[i].startsWith("   ") && lines[i].trim() !== ""))
      ) {
        if (/^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        } else {
          items[items.length - 1] += " " + lines[i].trim();
        }
        i++;
      }
      blocks.push(
        <ol key={`ol-${blockKey++}`} className="list-decimal pl-6 space-y-2 text-gray-800 dark:text-gray-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard Paragraph (collect consecutive non-empty plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{2,4}\s|>\s|[-*]\s|\d+\.\s)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={`p-${blockKey++}`} className="leading-relaxed text-gray-800 dark:text-gray-200">
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="space-y-4 text-sm sm:text-base">{blocks}</div>;
};

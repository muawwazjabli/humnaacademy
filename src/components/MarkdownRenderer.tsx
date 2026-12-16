"use client";

import React from "react";

/**
 * Clean, XSS-safe Markdown renderer for blog posts and policy pages.
 * Supports headings (##, ###, ####), blockquotes (>), ordered/unordered lists,
 * pipe tables, images (![alt](url)), bold (**text**), italic (*text*),
 * inline code (`code`), and links ([label](url)). Only http(s) & relative / URLs are allowed.
 */
function sanitizeMediaUrl(rawUrl: string): string {
  const clean = (rawUrl || "").trim();
  if (
    clean.startsWith("https://") ||
    clean.startsWith("http://") ||
    (clean.startsWith("/") && !clean.startsWith("//"))
  ) {
    return clean;
  }
  return "#";
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Match ![alt](url), **bold**, *italic*, `code`, or [label](url)
  const regex = /(!\[[^\]]*\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("![")) {
      const imgMatch = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imgMatch) {
        const [, altText, rawUrl] = imgMatch;
        const safeSrc = sanitizeMediaUrl(rawUrl);
        if (safeSrc !== "#") {
          tokens.push(
            <span key={`img-${keyIdx++}`} className="block my-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safeSrc}
                alt={altText || "Article illustration"}
                loading="lazy"
                className="w-full max-h-96 object-cover rounded-2xl border border-gray-200 dark:border-emerald-900 shadow-sm"
              />
            </span>
          );
        }
      }
    } else if (token.startsWith("**") && token.endsWith("**")) {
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
        const safeUrl = sanitizeMediaUrl(rawUrl);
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

function parseTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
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

    // Standalone image block
    const standaloneImg = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (standaloneImg) {
      const safeSrc = sanitizeMediaUrl(standaloneImg[2]);
      if (safeSrc !== "#") {
        blocks.push(
          <figure key={`fig-${blockKey++}`} className="my-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeSrc}
              alt={standaloneImg[1] || "Illustration"}
              loading="lazy"
              className="w-full max-h-96 object-cover rounded-2xl border border-gray-200 dark:border-emerald-900 shadow-sm"
            />
            {standaloneImg[1] && (
              <figcaption className="text-[11px] text-gray-500 mt-1.5 text-center">
                {standaloneImg[1]}
              </figcaption>
            )}
          </figure>
        );
      }
      i++;
      continue;
    }

    // Pipe Table (| col1 | col2 | followed by | :--- | :--- |)
    if (
      line.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const headers = parseTableCells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${blockKey++}`}
          className="my-5 overflow-x-auto rounded-2xl border border-gray-200 dark:border-emerald-900 shadow-xs"
        >
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-brand-cream/70 dark:bg-emerald-950/70 border-b border-gray-200 dark:border-emerald-900">
                {headers.map((h, idx) => (
                  <th key={idx} className="px-4 py-2.5 font-bold text-gray-900 dark:text-brand-gold">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/50 bg-white dark:bg-[#081d16]">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="hover:bg-gray-50 dark:hover:bg-emerald-950/30">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-4 py-2.5 text-gray-700 dark:text-gray-200">
                      {renderInline(r[cIdx] || "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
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
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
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

    // Paragraph (gather contiguous non-special lines)
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith(">") &&
      !lines[i].trim().startsWith("|") &&
      !lines[i].trim().startsWith("![") &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={`p-${blockKey++}`} className="text-gray-800 dark:text-gray-200 leading-relaxed text-base">
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="space-y-4">{blocks}</div>;
};

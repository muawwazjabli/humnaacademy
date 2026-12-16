"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = "items",
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 dark:border-emerald-900/50 bg-gray-50/50 dark:bg-[#071912] text-xs text-gray-600 dark:text-emerald-200/80">
      <div>
        Showing <span className="font-bold text-gray-900 dark:text-white">{start}–{end}</span> of{" "}
        <span className="font-bold text-gray-900 dark:text-white">{totalItems}</span> {itemLabel}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
          title="Previous page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d] disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-emerald-900/60"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>
        <span className="font-semibold px-2">
          Page {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Next page"
          title="Next page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d] disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-emerald-900/60"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

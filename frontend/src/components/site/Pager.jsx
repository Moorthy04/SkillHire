import { ChevronLeft, ChevronRight } from "lucide-react";

import { IconButton } from "@/components/ui";

export function Pager({ count, page, pageSize = 20, onPage }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(count, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-4 px-6 py-4 text-[13px] text-ink-2">
      <span className="tabular-nums">
        {from}–{to} of {count}
      </span>
      <div className="flex items-center gap-1">
        <IconButton label="Previous page" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="size-4" />
        </IconButton>
        <span className="min-w-16 text-center tabular-nums">
          {page} / {pages}
        </span>
        <IconButton label="Next page" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight className="size-4" />
        </IconButton>
      </div>
    </div>
  );
}

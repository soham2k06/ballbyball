import * as React from "react";

import { Link } from "@tanstack/react-router";

import { ArrowDownUp, Eye, Search, Users, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import PaginationNav from "@/components/pagination-nav";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

/** Title, one-line description and the page's primary actions. */
export function ListPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 [&>*:only-child]:col-span-2">
          {actions}
        </div>
      )}
    </div>
  );
}

/** Shown on someone else's profile: read only from a share link, or editable when you joined it by invite. */
export function SharedViewBanner({ name, editable = false }: { name?: string | null; editable?: boolean }) {
  const Icon = editable ? Users : Eye;
  return (
    <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5 text-sm">
      <Icon className="size-4 shrink-0 text-primary" />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">
          {editable
            ? name
              ? `Scoring for ${name}`
              : "Scoring on a shared profile"
            : name
              ? `Viewing ${name}'s cricket`
              : "Viewing a shared scorebook"}
        </span>
        <span className="text-muted-foreground">{editable ? " · changes save to their profile" : " · read only"}</span>
      </p>
      <Link to="/matches" className={buttonVariants({ variant: "ghost", size: "sm", className: "shrink-0 text-primary" })}>
        My matches
      </Link>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1 sm:max-w-xs", className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-11 pr-11 [&::-webkit-search-cancel-button]:hidden"
        aria-label={placeholder}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-2.5 text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export function SortSelect({
  value,
  onChange,
}: {
  value: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label={`Sort: ${value === "asc" ? "oldest" : "latest"} first`}
          />
        }
      >
        <ArrowDownUp className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={value} onValueChange={(v) => onChange(String(v))}>
          <DropdownMenuRadioItem value="desc">Latest first</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="asc">Oldest first</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ListToolbar({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 flex w-full items-center gap-2 sm:justify-between">
      {children}
    </div>
  );
}

export function ListFooter({
  page,
  pageSize,
  pageSizes,
  total,
  onPageChange,
  onPageSizeChange,
  onPrefetchEnter,
  onPrefetchLeave,
}: {
  page: number;
  pageSize: number;
  pageSizes: number[];
  total: number;
  // eslint-disable-next-line no-unused-vars
  onPageChange: (page: number) => void;
  // eslint-disable-next-line no-unused-vars
  onPageSizeChange: (size: number) => void;
  // eslint-disable-next-line no-unused-vars
  onPrefetchEnter?: (page: number) => void;
  onPrefetchLeave?: () => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="mt-6 flex w-full flex-col items-center gap-3 border-t pt-4 sm:flex-row sm:justify-between">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>Rows per page</span>
        <Select
          value={String(pageSize)}
          onChange={(e) => onPageSizeChange(parseInt(e.target.value))}
          className="h-10 w-20"
          aria-label="Rows per page"
        >
          {pageSizes.map((s) => (
            <option key={s} value={String(s)}>
              {s}
            </option>
          ))}
        </Select>
        <span className="tabular-nums">
          {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
        </span>
      </div>
      {totalPages > 1 && (
        <PaginationNav
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
          onPrefetchEnter={onPrefetchEnter}
          onPrefetchLeave={onPrefetchLeave}
        />
      )}
    </div>
  );
}

/** First-run state: what this list is for and what to do next. */
export function ListEmpty({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="bleed surface flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-6" />
      </div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function NoResults({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <div className="bleed surface flex flex-col items-center px-6 py-10 text-center">
      <Search className="mb-3 size-6 text-muted-foreground" />
      <p className="font-medium">No results for &ldquo;{query}&rdquo;</p>
      <p className="mt-1 text-sm text-muted-foreground">Check the spelling or try another name.</p>
      <Button variant="outline" size="sm" className="mt-4" onClick={onClear}>
        Clear search
      </Button>
    </div>
  );
}

/** A list still loading. `item` draws one card, shaped like the real ones. */
export function ListSkeleton({
  count,
  className,
  item,
}: {
  count: number;
  className: string;
  item: (index: number) => React.ReactNode;
}) {
  return (
    <ul className={className} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <React.Fragment key={i}>{item(i)}</React.Fragment>
      ))}
    </ul>
  );
}

/** Two-letter initials in a round chip. */
export function Initials({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const text =
    parts.length > 1
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`
      : (parts[0] ?? "?").slice(0, 2);
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 select-none items-center justify-center rounded-full bg-primary/10 text-xs font-bold uppercase text-primary",
        className,
      )}
    >
      {text}
    </span>
  );
}

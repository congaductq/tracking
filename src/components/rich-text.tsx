"use client";

import { Fragment, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { UserProfile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "./ui";

/* ------------------------------------------------------------------ */
/* Rendering: a small, safe subset of Markdown built as React nodes.   */
/* Supports **bold**, *italic*, `code`, links, @mentions, "- " lists,  */
/* "1. " lists and blank-line paragraphs. No HTML is ever injected.    */
/* ------------------------------------------------------------------ */

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;

function inline(text: string, mentions: string[], keyBase: string): ReactNode[] {
  // Split out @mentions first (longest names first so "An Nguyen" wins over "An").
  const names = [...mentions].sort((a, b) => b.length - a.length);
  const parts: ReactNode[] = [];
  let rest = text;
  let k = 0;
  while (rest) {
    let hit: { idx: number; name: string } | null = null;
    for (const n of names) {
      const idx = rest.indexOf("@" + n);
      if (idx >= 0 && (!hit || idx < hit.idx)) hit = { idx, name: n };
    }
    const chunk = hit ? rest.slice(0, hit.idx) : rest;
    parts.push(...formatChunk(chunk, `${keyBase}-${k++}`));
    if (!hit) break;
    parts.push(
      <span key={`${keyBase}-m${k++}`} className="rounded bg-jade-50 px-1 font-medium text-jade-800">
        @{hit.name}
      </span>,
    );
    rest = rest.slice(hit.idx + hit.name.length + 1);
  }
  return parts;
}

function formatChunk(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const [tok] = m;
    const key = `${keyBase}-${i++}`;
    if (m[1]) out.push(<code key={key} className="rounded bg-canvas px-1 py-px font-mono text-[0.9em]">{tok.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    else if (m[3]) out.push(<em key={key}>{tok.slice(1, -1)}</em>);
    else
      out.push(
        <a key={key} href={tok} target="_blank" rel="noopener noreferrer" className="break-all text-jade-700 underline underline-offset-2 hover:text-jade-800">
          {tok}
        </a>,
      );
    last = idx + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function RichText({ text, mentionNames = [], className }: { text: string; mentionNames?: string[]; className?: string }) {
  const blocks = useMemo(() => {
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    const out: ReactNode[] = [];
    let para: string[] = [];
    let list: { ordered: boolean; items: string[] } | null = null;
    const flushPara = () => {
      if (para.length) {
        const key = `p${out.length}`;
        out.push(
          <p key={key}>
            {para.map((l, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {inline(l, mentionNames, `${key}-${i}`)}
              </Fragment>
            ))}
          </p>,
        );
        para = [];
      }
    };
    const flushList = () => {
      if (list) {
        const key = `l${out.length}`;
        const Tag = list.ordered ? "ol" : "ul";
        out.push(
          <Tag key={key} className={cn("pl-5", list.ordered ? "list-decimal" : "list-disc")}>
            {list.items.map((it, i) => (
              <li key={i}>{inline(it, mentionNames, `${key}-${i}`)}</li>
            ))}
          </Tag>,
        );
        list = null;
      }
    };
    for (const line of lines) {
      const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
      const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      if (bullet || num) {
        flushPara();
        const ordered = !!num && !bullet;
        if (list && list.ordered !== ordered) flushList();
        list = list ?? { ordered, items: [] };
        list.items.push((bullet ?? num)![1]);
      } else if (!line.trim()) {
        flushPara();
        flushList();
      } else {
        flushList();
        para.push(line);
      }
    }
    flushPara();
    flushList();
    return out;
  }, [text, mentionNames]);
  return <div className={cn("space-y-2 leading-relaxed break-words", className)}>{blocks}</div>;
}

/* ------------------------------------------------------------------ */
/* Input with @mention autocomplete.                                   */
/* ------------------------------------------------------------------ */

/** Mentioned user ids whose "@Name" still appears in the text. */
export function extractMentions(text: string, people: UserProfile[]): string[] {
  return people.filter((p) => text.includes("@" + p.displayName)).map((p) => p.uid);
}

export function MentionTextarea({
  value,
  onChange,
  people,
  onSubmit,
  placeholder,
  rows = 2,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  people: UserProfile[];
  onSubmit?: () => void;
  placeholder?: string;
  rows?: number;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<{ start: number; text: string } | null>(null);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    if (!query) return [];
    const q = query.text.toLowerCase();
    return people.filter((p) => p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().startsWith(q)).slice(0, 6);
  }, [query, people]);

  const detect = (v: string, caret: number) => {
    const before = v.slice(0, caret);
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(before);
    if (m) {
      setQuery({ start: caret - m[2].length - 1, text: m[2] });
      setActive(0);
    } else setQuery(null);
  };

  const pick = (p: UserProfile) => {
    if (!query || !ref.current) return;
    const caret = ref.current.selectionStart;
    const next = value.slice(0, query.start) + "@" + p.displayName + " " + value.slice(caret);
    onChange(next);
    setQuery(null);
    const pos = query.start + p.displayName.length + 2;
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (query && matches.length) {
      if (e.key === "ArrowDown") return e.preventDefault(), setActive((a) => (a + 1) % matches.length);
      if (e.key === "ArrowUp") return e.preventDefault(), setActive((a) => (a - 1 + matches.length) % matches.length);
      if (e.key === "Enter" || e.key === "Tab") return e.preventDefault(), pick(matches[active]);
      if (e.key === "Escape") return e.preventDefault(), e.stopPropagation(), setQuery(null);
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      onSubmit?.();
    }
  };

  return (
    <div className="relative">
      <textarea
        ref={ref}
        rows={rows}
        autoFocus={autoFocus}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          detect(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
        className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-jade-600 focus:ring-2 focus:ring-jade-600/20 focus:outline-none"
        aria-autocomplete="list"
        aria-controls={query && matches.length > 0 ? "mention-list" : undefined}
      />
      {query && matches.length > 0 && (
        <ul id="mention-list" role="listbox" className="absolute bottom-full left-0 z-20 mb-1 w-64 overflow-hidden rounded-lg border border-line bg-white py-1 shadow-lg">
          {matches.map((p, i) => (
            <li
              key={p.uid}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm", i === active && "bg-jade-50")}
            >
              <Avatar user={p} size={22} />
              <span className="truncate">{p.displayName}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

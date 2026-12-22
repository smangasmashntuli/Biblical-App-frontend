"use client";
import { useEffect, useRef, useState } from "react";
import catalog from "./catalog.json";

const chapters = catalog.flatMap((book) =>
  book.chapters.map((number) => ({ book, number })),
);
type Verse = [number, string];

function citation(ref: string) {
  const parts = /^(.+) (\d+):(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(ref);
  if (!parts) return null;
  const index = chapters.findIndex(
    ({ book, number }) => book.name === parts[1] && number === Number(parts[2]),
  );
  const first = Number(parts[3]),
    last = Number(parts[4] ?? parts[3]);
  return index < 0 || last < first ? null : { index, first, last };
}

function Chapter({
  code,
  number,
  first,
  last,
}: {
  code: string;
  number: number;
  first?: number;
  last?: number;
}) {
  const [content, setContent] = useState<Verse[] | null | "error">(null);
  const [attempt, retry] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let active = true;
    async function load() {
      try {
        const res = await fetch("/bible/" + code + ".json", {
          signal: controller.signal,
          cache: attempt ? "reload" : "default",
        });
        if (!res.ok) throw Error();
        const rows = (await res.json())[number] as Verse[];
        if (
          !Array.isArray(rows) ||
          !rows.length ||
          rows.some(
            ([n, t]) =>
              !Number.isInteger(n) || typeof t !== "string" || !t.trim(),
          )
        )
          throw Error();
        if (
          first &&
          (!rows.some(([n]) => n === first) || !rows.some(([n]) => n === last))
        )
          throw Error();
        if (active) setContent(rows);
      } catch {
        if (active) setContent("error");
      } finally {
        clearTimeout(timer);
      }
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [code, number, first, last, attempt]);
  useEffect(() => {
    if (Array.isArray(content)) {
      const target = area.current?.querySelector("mark");
      target?.scrollIntoView({ block: "center" });
    }
  }, [content]);
  return (
    <div
      ref={area}
      className="reading"
      tabIndex={0}
      role="region"
      aria-label="Chapter text"
    >
      {content === null ? (
        <p role="status">Loading chapter…</p>
      ) : content === "error" ? (
        <div role="alert">
          <p>
            Unable to load this chapter. Your place is saved while the reader is
            open.
          </p>
          <button
            onClick={() => {
              setContent(null);
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : (
        content.map(([n, text]) => (
          <p key={n}>
            <sup>{n}</sup>{" "}
            {first && last && n >= first && n <= last ? (
              <mark>{text}</mark>
            ) : (
              text
            )}
          </p>
        ))
      )}
    </div>
  );
}

export default function Reader({
  reference,
  close,
}: {
  reference: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const original = citation(reference);
  const [index, go] = useState(original?.index ?? 0);
  const [jump, setJump] = useState(0);
  const { book, number } = chapters[index];
  const [chosen, choose] = useState(original);
  const highlight = chosen?.index === index ? chosen : null;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="reader"
      ref={dialog}
      aria-label="Bible reader"
      onCancel={close}
    >
      <div className="readerBar">
        <button onClick={close}>← Back to guidance</button>
        <span>WEB</span>
      </div>
      <div className="selectors">
        <select
          aria-label="Book"
          value={book.code}
          onChange={(e) =>
            go(chapters.findIndex((c) => c.book.code === e.target.value))
          }
        >
          {catalog.map((b) => (
            <option value={b.code} key={b.code}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Chapter"
          value={number}
          onChange={(e) =>
            go(
              chapters.findIndex(
                (c) => c.book === book && c.number === Number(e.target.value),
              ),
            )
          }
        >
          {book.chapters.map((n) => (
            <option key={n} value={n}>
              Chapter {n}
            </option>
          ))}
        </select>
      </div>
      <form
        className="verses"
        key={index}
        onSubmit={(e) => {
          e.preventDefault();
          const field = e.currentTarget.elements.namedItem(
            "verses",
          ) as HTMLInputElement;
          const range = citation(
            book.name + " " + number + ":" + field.value.trim(),
          );
          if (!range || !range.first) {
            field.setCustomValidity("Enter a verse number or range.");
            field.reportValidity();
            return;
          }
          choose(range);
          setJump((n) => n + 1);
        }}
      >
        <input
          name="verses"
          required
          autoComplete="off"
          aria-label="Verse or range"
          placeholder="Verse or range, e.g. 6–7"
          onChange={(e) => e.target.setCustomValidity("")}
        />
        <button>Go</button>
      </form>
      <div className="readerTitle">
        <h2 aria-live="polite">
          {book.name} {number}
        </h2>
        {original ? (
          <button
            onClick={() => {
              choose(original);
              go(original.index);
              setJump((n) => n + 1);
            }}
          >
            Jump to {reference}
          </button>
        ) : (
          <span>World English Bible</span>
        )}
      </div>
      {reference && !original ? (
        <p role="alert">
          This reference could not be found. Choose a chapter or return to
          guidance.
        </p>
      ) : (
        <Chapter
          key={index + "-" + jump}
          code={book.code}
          number={number}
          first={highlight?.first}
          last={highlight?.last}
        />
      )}
      <div className="readerBar">
        <button disabled={index === 0} onClick={() => go(index - 1)}>
          ← Previous
        </button>
        <span>
          {book.chapters.indexOf(number) + 1} / {book.chapters.length}
        </span>
        <button
          disabled={index === chapters.length - 1}
          onClick={() => go(index + 1)}
        >
          Next →
        </button>
      </div>
    </dialog>
  );
}

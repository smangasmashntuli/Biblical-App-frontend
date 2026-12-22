import { useEffect, useState } from "react";
import catalog from "./catalog.json";

const chapters = catalog.flatMap(({ name, code, chapters }) =>
  chapters.map((chapter) => ({ name, code, chapter })),
);

type Daily = { reference: string; text: string };
async function selectVerse(date: Date, signal: AbortSignal): Promise<Daily> {
  // Seed from the local calendar date so reloads need no stored state.
  let seed =
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  function pick(length: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % length;
  }
  const { name, code, chapter } = chapters[pick(chapters.length)];
  const response = await fetch("/bible/" + code + ".json", { signal });
  if (!response.ok) throw Error();
  const verses: [number, string][] = (await response.json())[chapter];
  const [number, text] = verses[pick(verses.length)];
  return { reference: name + " " + chapter + ":" + number, text };
}

export default function DailyVerse({ open }: { open: (ref: string) => void }) {
  const [verse, setVerse] = useState<Daily | "error" | null>(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let timer: number;
    let request: AbortController | undefined;
    function refresh() {
      const now = new Date();
      const midnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
      request?.abort();
      const controller = new AbortController();
      request = controller;
      selectVerse(now, controller.signal)
        .then((value) => {
          if (!controller.signal.aborted) setVerse(value);
        })
        .catch(() => {
          if (!controller.signal.aborted) setVerse("error");
        });
    }
    refresh();
    function resume() {
      if (document.visibilityState === "visible") refresh();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      request?.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [attempt]);
  return (
    <div className="daily">
      <h1>Verse of the day</h1>
      {verse === "error" ? (
        <button onClick={() => retry((n) => n + 1)}>
          Try loading today’s verse again
        </button>
      ) : verse ? (
        <>
          <blockquote>{verse.text}</blockquote>
          <button aria-haspopup="dialog" onClick={() => open(verse.reference)}>
            {verse.reference} · WEB ↗
          </button>
        </>
      ) : (
        <p>Loading today’s verse…</p>
      )}
    </div>
  );
}

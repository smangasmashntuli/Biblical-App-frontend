"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import catalog from "./catalog.json";
import { Chapter } from "./Reader";
import Reader from "./Reader";
import Support from "./Support";
import { needsSupport } from "./safety";

type Passage = {
  reference: string;
  text: string;
  translation: string;
  commentary?: { meaning: string; application: string };
};
type Turn = {
  role: "user" | "assistant";
  content: string;
  passages?: Passage[];
};

export default function BibleScreen() {
  const [bookCode, setBookCode] = useState("GEN");
  const [chapterNumber, setChapterNumber] = useState<number | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<
    "idle" | "blank" | "sending" | "failed" | "unavailable" | "busy"
  >("idle");
  const [reader, openReader] = useState<string | null>(null);
  const [help, showHelp] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const pending = status === "sending";
  const book = catalog.find((item) => item.code === bookCode) ?? catalog[0];

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const outgoing = message.trim();
    if (!/[^\p{White_Space}\p{C}\p{M}]/u.test(outgoing)) {
      setStatus("blank");
      input.current?.focus();
      return;
    }
    if (needsSupport(outgoing)) {
      showHelp(true);
      setMessage("");
      return;
    }
    if (chapterNumber === null) return;

    setTurns((previous) => [...previous, { role: "user", content: outgoing }]);
    setMessage("");
    setStatus("sending");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: outgoing,
          chapter: { code: book.code, number: chapterNumber },
          history: turns.slice(-8).map(({ role, content }) => ({
            role,
            content,
          })),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(265000),
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (response.status === 429) {
        setStatus("busy");
        return;
      }
      if (response.status === 503) {
        setStatus("unavailable");
        return;
      }
      const data = await response.json();
      if (!response.ok || !data.received || !data.result) throw new Error();
      const result = data.result;
      let reply: Turn;
      if (result.kind === "chapter_answer") {
        reply = {
          role: "assistant",
          content: result.answer,
          passages: result.passages,
        };
      } else if (result.kind === "chapter_recommendations") {
        reply = {
          role: "assistant",
          content: result.passages?.length
            ? `I couldn't find a clear answer in ${book.name} ${chapterNumber}. These passages may speak more directly to what you described:`
            : `I couldn't find a clear answer in ${book.name} ${chapterNumber}, or a closely related passage. Try another question or chapter.`,
          passages: result.passages,
        };
      } else if (result.kind === "support") {
        showHelp(true);
        setStatus("idle");
        return;
      } else if (result.kind === "offline") {
        setStatus("unavailable");
        return;
      } else {
        reply = {
          role: "assistant",
          content:
            result.kind === "clarify"
              ? "Could you share a little more about what you're asking?"
              : `I couldn't find a clear answer in ${book.name} ${chapterNumber}. Try another question or chapter.`,
        };
      }
      setTurns((previous) => [...previous, reply]);
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <>
      <header className="bibleHeader">
        <div>
          <strong>Biblical Chat AI</strong>
          <p>A companion for exploring Scripture</p>
        </div>
        <Link href="/">Home</Link>
      </header>
      {help && <Support close={() => showHelp(false)} />}
      {reader !== null && (
        <Reader reference={reader} close={() => openReader(null)} />
      )}
      <main className="bibleScreen">
        <section className="bibleIntro">
          <p className="eyebrow">WORLD ENGLISH BIBLE</p>
          <h1>Read and explore Scripture</h1>
          <p>Choose a book and chapter to read alongside a chapter-aware chat.</p>
          <div className="bibleSelectors">
            <label>
              Book
              <select
                aria-label="Book"
                value={bookCode}
                disabled={pending}
                onChange={(event) => {
                  setBookCode(event.target.value);
                  setChapterNumber(null);
                  setTurns([]);
                  setMessage("");
                  setStatus("idle");
                }}
              >
                {catalog.map((item) => (
                  <option value={item.code} key={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Chapter
              <select
                aria-label="Chapter"
                value={chapterNumber ?? ""}
                disabled={pending}
                onChange={(event) => {
                  const value = event.target.value;
                  const selected = Number(value);
                  setChapterNumber(
                    value && Number.isInteger(selected) ? selected : null,
                  );
                  setTurns([]);
                  setMessage("");
                  setStatus("idle");
                }}
              >
                <option value="">Choose a chapter</option>
                {book.chapters.map((number) => (
                  <option value={number} key={number}>
                    Chapter {number}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {chapterNumber === null ? (
          <section className="chapterPrompt">
            <span aria-hidden="true">✦</span>
            <h2>Your reading space is ready</h2>
            <p>Select a chapter above to begin reading and chatting with it.</p>
          </section>
        ) : (
          <section className="bibleWorkspace" aria-label="Bible chapter and chat">
            <article className="chapterPane">
              <div className="paneHeading">
                <div>
                  <p className="eyebrow">READING</p>
                  <h2>{book.name} {chapterNumber}</h2>
                </div>
                <span>WEB</span>
              </div>
              <Chapter
                key={`${bookCode}-${chapterNumber}`}
                code={bookCode}
                number={chapterNumber}
              />
              <div className="chapterNavigation">
                <button
                  disabled={pending || chapterNumber <= 1}
                  onClick={() => {
                    setChapterNumber(chapterNumber - 1);
                    setTurns([]);
                    setMessage("");
                    setStatus("idle");
                  }}
                >
                  ← Previous
                </button>
                <button
                  disabled={pending || chapterNumber >= book.chapters.length}
                  onClick={() => {
                    setChapterNumber(chapterNumber + 1);
                    setTurns([]);
                    setMessage("");
                    setStatus("idle");
                  }}
                >
                  Next →
                </button>
              </div>
            </article>

            <section className="chapterChat" aria-label="Chat with this chapter">
              <div className="paneHeading">
                <div>
                  <p className="eyebrow">CHAPTER COMPANION</p>
                  <h2>Ask about this chapter</h2>
                </div>
                <span>✧</span>
              </div>
              <div className="chapterThread" aria-live="polite">
                {!turns.length && (
                  <div className="chapterWelcome">
                    <p>
                      Ask a question about {book.name} {chapterNumber}, or
                      describe what is on your mind. Answers are grounded in
                      this chapter; if another passage fits better, I’ll suggest it.
                    </p>
                    <div className="chapterPrompts">
                      {[
                        "What is the main message of this chapter?",
                        "Which verse should I reflect on?",
                      ].map((prompt) => (
                        <button
                          key={prompt}
                          onClick={() => {
                            setMessage(prompt);
                            input.current?.focus();
                          }}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {turns.map((turn, index) => (
                  <article
                    className={`chatTurn ${turn.role}`}
                    key={`${index}-${turn.role}`}
                  >
                    <p>{turn.content}</p>
                    {turn.passages?.map((passage) => (
                      <section className="chatPassage" key={passage.reference}>
                        <button onClick={() => openReader(passage.reference)}>
                          {passage.reference} ↗
                        </button>
                        <blockquote>{passage.text}</blockquote>
                        {passage.commentary?.application && (
                          <p>{passage.commentary.application}</p>
                        )}
                      </section>
                    ))}
                  </article>
                ))}
                {pending && (
                  <p className="chatStatus" role="status">
                    Reading the chapter and preparing an answer…
                  </p>
                )}
                {status !== "idle" && status !== "sending" && (
                  <p className="chatStatus error" role="status">
                    {status === "blank" && "Please enter a message."}
                    {status === "failed" &&
                      "Unable to send. Check your connection and try again."}
                    {status === "busy" &&
                      "Guidance is busy. Please try again in a moment."}
                    {status === "unavailable" &&
                      "Chapter chat is unavailable. Please try again later."}
                  </p>
                )}
              </div>
              <form className="chapterComposer" onSubmit={send}>
                <textarea
                  ref={input}
                  maxLength={2000}
                  rows={2}
                  aria-label="Message about this chapter"
                  placeholder="Ask about this chapter or share what you're facing…"
                  value={message}
                  readOnly={pending}
                  aria-invalid={status === "blank"}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    setStatus("idle");
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <button type="submit" disabled={pending}>
                  {pending ? "Thinking…" : "Send"}
                </button>
              </form>
              <p className="chapterPrivacy">
                This chat is not saved. Answers may need careful interpretation.
              </p>
            </section>
          </section>
        )}
      </main>
    </>
  );
}

"use client";

import Link from "next/link";
import DailyVerse from "./DailyVerse";
import Support from "./Support";
import { needsSupport } from "./safety";
import Reader from "./Reader";
import { flushSync } from "react-dom";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

export default function Home() {
  const [help, showHelp] = useState(false);
  const [reading, openReader] = useState<string | null>(null);
  const [result, setResult] = useState<
    | {
        kind: "verse";
        passages: Array<{
          reference: string;
          text: string;
          translation: string;
          commentary?: { meaning: string; application: string };
        }>;
      }
    | { kind: "none" | "clarify" }
  >();
  const [question, setQuestion] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<
    "idle" | "blank" | "sending" | "failed" | "unavailable" | "busy" | "sent"
  >("idle");
  const current = useRef<AbortController | null>(null);
  const [fieldKey, resetField] = useState(0);
  const clear = useCallback(() => {
    const request = current.current;
    current.current = null;
    request?.abort();
    setQuestion("");
    openReader(null);
    showHelp(false);
    setResult(undefined);
    setMessage("");
    setStatus("idle");
    // Replace the native textarea to discard its undo history too.
    resetField((key) => key + 1);
  }, []);

  useEffect(() => {
    const leave = () => flushSync(clear);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) leave();
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", restore);
      current.current?.abort();
      current.current = null;
    };
  }, [clear]);
  const input = useRef<HTMLTextAreaElement>(null);
  const pending = status === "sending";

  const retrying =
    !message &&
    (status === "failed" || status === "unavailable" || status === "busy");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (current.current) return;
    const outgoing = retrying ? question : message.trim();
    if (!/[^\p{White_Space}\p{C}\p{M}]/u.test(outgoing)) {
      setStatus("blank");
      input.current?.focus();
      return;
    }
    if (needsSupport(outgoing)) {
      clear();
      showHelp(true);
      return;
    }
    const request = new AbortController();
    current.current = request;
    setResult(undefined);
    setQuestion(outgoing);
    setMessage("");
    resetField((key) => key + 1);
    setStatus("sending");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: outgoing }),
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(265000)]),
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (current.current !== request) return;
      if (response.status === 429) {
        setStatus("busy");
        return;
      }
      if (response.status === 503) {
        setStatus("unavailable");
        return;
      }
      const data = await response.json();
      if (current.current !== request) return;
      if (!response.ok || !data.received || !data.result) throw new Error();
      if (data.result.kind === "support") {
        clear();
        showHelp(true);
        return;
      }
      if (data.result.kind === "offline") {
        setStatus("unavailable");
        return;
      }
      setResult(
        data.result.kind === "verse" && !data.result.passages
          ? { kind: "verse", passages: [data.result] }
          : data.result,
      );
      setStatus("sent");
    } catch {
      if (current.current === request) setStatus("failed");
    } finally {
      if (current.current === request) current.current = null;
    }
  }

  return (
    <>
      <header>
        <div>
          <strong>Biblical Chat AI</strong>
          <p>A companion for exploring Scripture</p>
        </div>
        <Link href="/bible">Read Bible</Link>
      </header>
      {help && <Support close={() => showHelp(false)} />}
      {reading !== null && (
        <Reader reference={reading} close={() => openReader(null)} />
      )}
      <main>
        <section className="hero">
          <DailyVerse open={openReader} />
          <svg className="scene" viewBox="0 0 220 156" aria-hidden="true">
            <defs>
              <clipPath id="sky">
                <circle cx="110" cy="80" r="69" />
              </clipPath>
              <g id="sprig">
                <path d="M41 126Q15 103 15 78M18 99Q4 91 3 79Q17 83 18 99ZM25 108Q20 92 29 84Q34 95 25 108ZM33 118Q12 117 5 107Q19 104 33 118Z" />
              </g>
            </defs>
            <circle cx="110" cy="80" r="69" fill="#deeff5" />
            <circle cx="110" cy="80" r="61" strokeDasharray="2 5" />
            <g clipPath="url(#sky)">
              {Array.from({ length: 16 }, (_, i) => (
                <path
                  key={i}
                  transform={`rotate(${i * 22.5} 110 65)`}
                  d="M110 37v-9"
                />
              ))}
              <path d="M110 39v61M94 56h32" strokeWidth="3" />
              <path fill="#f9fdff" d="M38 96Q78 70 126 105T190 86V155H38Z" />
              <path fill="#bddde9" d="M38 123Q90 101 120 94T190 91V155H38Z" />
              <path fill="#eaf6fb" d="M35 109Q75 96 122 118T188 125V156H35Z" />
              <path d="M44 116Q74 104 109 120T176 134M49 121Q74 112 104 126T160 141" />
            </g>
            <use href="#sprig" />
            <use href="#sprig" transform="translate(220) scale(-1 1)" />
            <path d="M43 40v10m-5-5h10m133-21v12m-6-6h12M48 134v8m-4-4h8m116-5v10m-5-5h10" />
          </svg>
        </section>
        <div className="toolbar">
          <h2>
            <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 16a9 9 0 1 1 4 4l-5 1z" />
            </svg>
            Conversation
          </h2>
        </div>
        <section className="thread">
          <h3>Biblical Chat</h3>
          <p className="welcome">
            Welcome! I’m here to help you explore the Bible. Ask about a verse,
            a biblical theme, or where to start reading. What’s on your mind
            today?
          </p>
          {!question && (
            <div className="suggestions">
              <h3>Try asking</h3>
              {[
                "How can I pray?",
                "What is faith?",
                "Help me understand Psalm 23",
              ].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => {
                    setMessage(prompt);
                    setStatus("idle");
                    input.current?.focus();
                  }}
                >
                  {prompt}
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                  >
                    <path d="M3 13L13 3M4 3h9v9" />
                  </svg>
                </button>
              ))}
            </div>
          )}
          {question && <p className="question">{question}</p>}
          <div id="feedback" role="status" className={status}>
            {status === "blank" && "Please enter a message."}
            {status === "failed" &&
              "Unable to send. Check your connection and retry."}
            {status === "busy" &&
              "Guidance is busy. Please retry in a moment or open Read Bible."}
            {status === "unavailable" &&
              "Guidance is unavailable. Please retry or open Read Bible."}
            {status === "sent" &&
              result?.kind === "verse" &&
              result.passages.slice(0, 3).map((passage, index) => (
                <article className="guidance" key={passage.reference}>
                  <div className="count">
                    PASSAGE {index + 1} OF {Math.min(3, result.passages.length)}
                  </div>
                  <section className="passage">
                    <h2>
                      <a
                        href="#chapter"
                        aria-haspopup="dialog"
                        onClick={(e) => {
                          e.preventDefault();
                          openReader(passage.reference);
                        }}
                      >
                        {passage.reference}
                      </a>
                    </h2>
                    <blockquote>{passage.text}</blockquote>
                    <cite>{passage.translation}</cite>
                  </section>
                  <section className="reflection">
                    <h2>AI-generated commentary</h2>
                    {passage.commentary?.meaning &&
                    passage.commentary?.application ? (
                      <>
                        <h3>What this means</h3>
                        <p>{passage.commentary.meaning}</p>
                        <h3>For your situation</h3>
                        <p>{passage.commentary.application}</p>
                        <small>
                          Both reflections are generated by Qwen on the server.
                          Check the interpretation against the full chapter.
                        </small>
                      </>
                    ) : (
                      <p>
                        The explanation is unavailable. You can still read the
                        passage above.
                      </p>
                    )}
                  </section>
                </article>
              ))}
            {status === "sent" &&
              result?.kind === "none" &&
              "No suitable passage found. Try rephrasing your concern."}
            {status === "sent" &&
              result?.kind === "clarify" &&
              "Could you describe what happened and how you feel in a new message?"}
            {status === "sending" &&
              "Searching the Bible and preparing your reflections…"}
          </div>
        </section>
        <footer>
          <form className="composer" onSubmit={send} autoComplete="off">
            <textarea
              key={fieldKey}
              ref={input}
              spellCheck={false}
              autoCorrect="off"
              autoComplete="off"
              maxLength={2000}
              rows={1}
              aria-label="Your message"
              placeholder="Ask a question about the Bible..."
              value={message}
              readOnly={pending}
              aria-invalid={status === "blank"}
              aria-describedby="feedback"
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              onChange={(e) => {
                setMessage(e.target.value);
                if (status !== "sent") setStatus("idle");
              }}
            />
            <button type="submit" disabled={pending}>
              {pending ? "Sending…" : retrying ? "Retry" : "Send"}
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path d="M10 17V3M4 9l6-6 6 6" />
              </svg>
            </button>
          </form>
          <div className="privacy">
            <Link href="/bible">Read Bible</Link>
            <span>
              Messages go to the server for a reply. No chat history is saved.
            </span>
            <button onClick={() => showHelp(true)}>Get urgent help</button>
          </div>
        </footer>
      </main>
    </>
  );
}

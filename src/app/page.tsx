"use client";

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
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<
    "idle" | "blank" | "sending" | "failed" | "unavailable" | "sent"
  >("idle");
  const current = useRef<AbortController | null>(null);
  const [fieldKey, resetField] = useState(0);
  const clear = useCallback(() => {
    const request = current.current;
    current.current = null;
    request?.abort();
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

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (current.current) return;
    setResult(undefined);
    if (!/[^\p{White_Space}\p{C}\p{M}]/u.test(message)) {
      setStatus("blank");
      input.current?.focus();
      return;
    }
    if (needsSupport(message)) {
      clear();
      showHelp(true);
      return;
    }
    const request = new AbortController();
    current.current = request;
    setStatus("sending");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(265000)]),
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (current.current !== request) return;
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
      setMessage("");
      resetField((key) => key + 1);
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
        <strong>
          <svg
            width="36"
            height="36"
            viewBox="0 0 36 36"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M18 30Q12 25 2 26V11Q12 10 18 16Q24 10 34 11V26Q24 25 18 30V16M18 10V2M12 10L8 5M24 10L28 5" />
          </svg>
          Selah
        </strong>
        <nav>
          <button className="urgent" onClick={() => showHelp(true)}>
            Get urgent help
          </button>
          <button className="browse" onClick={() => openReader("")}>
            Read Bible
          </button>
        </nav>
      </header>
      {help && <Support close={() => showHelp(false)} />}
      {reading !== null && (
        <Reader reference={reading} close={() => openReader(null)} />
      )}
      <main>
        <small>PAUSE &amp; REFLECT</small>
        <h1>What’s on your heart?</h1>
        <p>Describe your concern to search the full World English Bible.</p>
        <form onSubmit={send} autoComplete="off">
          <textarea
            key={fieldKey}
            ref={input}
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            rows={5}
            aria-label="Your message"
            placeholder="I’ve been thinking about…"
            value={message}
            readOnly={pending}
            aria-invalid={status === "blank"}
            aria-describedby="feedback"
            onChange={(e) => {
              setResult(undefined);
              setMessage(e.target.value);
              setStatus("idle");
            }}
          />
          <div className="actions">
            <button
              type="button"
              disabled={!message && status === "idle"}
              onClick={() => {
                flushSync(clear);
                input.current?.focus();
              }}
            >
              Clear
            </button>
            <button type="submit" disabled={pending}>
              {pending
                ? "Sending…"
                : status === "failed" || status === "unavailable"
                  ? "Retry"
                  : "Send"}
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path d="M2 10H17M10 3L17 10L10 17" />
              </svg>
            </button>
          </div>
        </form>
        <div id="feedback" role="status" className={status}>
          {status === "blank" && "Please enter a message."}
          {status === "failed" &&
            "Unable to send. Check your connection and retry."}
          {status === "unavailable" &&
            "Local guidance is unavailable. Please retry or open Read Bible."}
          {status === "sent" &&
            result?.kind === "verse" &&
            result.passages.slice(0, 4).map((passage, index) => (
              <article className="guidance" key={passage.reference}>
                <div className="count">
                  PASSAGE {index + 1} OF {result.passages.length}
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
                        Both reflections are generated locally by Qwen. Check
                        the interpretation against the full chapter.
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
            "Searching the Bible and preparing your reflections locally…"}
          {status === "idle" && "No account needed. No conversation history."}
        </div>
      </main>
      <svg
        className="land"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="#eee3cb"
          d="M0 80 Q180 45 440 155 T960 115 T1440 42V240H0Z"
        />
        <path
          fill="#cbd1b6"
          d="M0 34 C300 53 450 240 904 150 S1260 42 1440 75V240H0Z"
        />
        <path
          fill="#9ead93"
          d="M0 102 Q230 70 660 216 Q980 252 1440 110V240H0Z"
        />
        <path fill="#657f70" d="M0 148 Q330 230 640 230 T1440 162V240H0Z" />
      </svg>
    </>
  );
}

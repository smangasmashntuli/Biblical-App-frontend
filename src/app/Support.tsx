import { useEffect, useRef } from "react";

export default function Support({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="support"
      onCancel={close}
      aria-labelledby="helpTitle"
      aria-describedby="helpIntro"
    >
      <button className="dismiss" onClick={close}>
        Close ×
      </button>
      <h2 id="helpTitle">Get urgent help</h2>
      <p id="helpIntro">
        You deserve support. If you or someone else is in immediate danger, call
        emergency services now. If you can do so safely, move away from danger
        and ask someone you trust to stay with you.
      </p>
      <h3>South Africa</h3>
      <a className="emergency" href="tel:112">
        Call 112 from a mobile phone
      </a>
      <a href="tel:10111">Police emergency · 10111</a>
      <a href="tel:+27800567567?oai_link_source=model_response_hotline">
        SADAG Suicide Crisis Line · 0800 567 567
      </a>
      <p>Outside South Africa, call your local emergency number.</p>
      <p className="notice">
        Biblical Chat cannot contact emergency services for you. No one monitors your
        messages.
      </p>
    </dialog>
  );
}

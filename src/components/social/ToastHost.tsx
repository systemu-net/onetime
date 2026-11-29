// Shows the latest toast() for a few seconds, at the bottom of the page.
import { useEffect, useState } from "react";
import { onToast } from "./toast";

export default function ToastHost() {
  const [message, setMessage] = useState<{ text: string; at: number } | null>(null);

  useEffect(() => onToast((text) => setMessage({ text, at: Date.now() })), []);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 4200);
    return () => window.clearTimeout(timer);
  }, [message]);

  return (
    <div className="tlp-toast-wrap" role="status" aria-live="polite">
      {message && (
        <div key={message.at} className="tlp-toast">
          {message.text}
        </div>
      )}
    </div>
  );
}

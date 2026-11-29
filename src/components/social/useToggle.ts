// toggleQueue.ts for React: what's shown, and the toggle to change it.
import { useEffect, useRef, useState } from "react";
import { createToggle, type Toggle } from "./toggleQueue";

export function useToggle<T>(
  /** The server's state as last loaded; a new value is taken while idle. */
  initial: boolean,
  send: (on: boolean) => Promise<T>,
  options: { onSettled?: (result: T, on: boolean) => void; onError?: (error: unknown) => void } = {},
): [boolean, Toggle] {
  const [shown, setShown] = useState(initial);
  const latest = useRef({ send, ...options });
  latest.current = { send, ...options };
  const toggle = useRef<Toggle | null>(null);
  if (!toggle.current) {
    toggle.current = createToggle<T>({
      initial,
      send: (on) => latest.current.send(on),
      onShown: setShown,
      onSettled: (result, on) => latest.current.onSettled?.(result, on),
      onError: (error) => latest.current.onError?.(error),
    });
  }

  useEffect(() => {
    toggle.current?.sync(initial);
  }, [initial]);

  return [shown, toggle.current];
}

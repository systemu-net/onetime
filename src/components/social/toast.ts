// A one-line notice at the bottom of the page for what didn't work ("That
// like didn't go through") or just happened ("You blocked @anna"). Anything
// can call toast(); ToastHost on the page shows the latest for a few seconds.
import { PostApiError } from "@/apis/posts";

type Listener = (message: string) => void;
const listeners = new Set<Listener>();

export function toast(message: string) {
  listeners.forEach((listener) => listener(message));
}

export function onToast(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Plain words for a failed request. */
export function socialError(error: unknown, fallback = "That didn't go through. Try again."): string {
  if (error instanceof PostApiError) {
    if (error.status === 401) return "Sign in again to do that.";
    if (error.status === 0 || error.status >= 500) return fallback;
    return error.message || fallback;
  }
  return fallback;
}

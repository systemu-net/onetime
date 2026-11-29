// The creator showed or removed a held comment: comment lists that are open
// load again, so a shown comment appears where it belongs.
const listeners = new Set<() => void>();

export function emitModerated() {
  listeners.forEach((listener) => listener());
}

export function onModerated(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

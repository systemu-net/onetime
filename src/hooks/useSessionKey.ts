import { useState } from "react";

// Remount viewer-specific UI before it can render another account's data.
// The React key is a local revision, never the credential itself.
export function useSessionKey(token?: string) {
  const [session, setSession] = useState({ token, revision: 0 });
  if (session.token !== token) {
    setSession({ token, revision: session.revision + 1 });
  }
  return session.revision;
}

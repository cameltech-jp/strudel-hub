import { useState, useEffect } from "react";

/**
 * Returns `window.location.origin` on the client, empty string during SSG.
 * React hydration fills in the real value after mount.
 */
export function useHost(): string {
  const [host, setHost] = useState("");
  useEffect(() => {
    setHost(window.location.origin);
  }, []);
  return host;
}

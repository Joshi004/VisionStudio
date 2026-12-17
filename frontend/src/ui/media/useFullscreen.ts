import { useCallback, useEffect, useRef, useState } from "react";

export { isTypingTarget } from "../selection/keys";

/**
 * Full screen for one element (a player and its controls). `fullscreen` follows the browser,
 * so Esc, which the browser handles itself, is reflected too.
 */
export function useFullscreen<T extends HTMLElement = HTMLDivElement>() {
  const containerRef = useRef<T | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null && document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const element = containerRef.current;
    if (element === null) {
      return;
    }
    if (document.fullscreenElement === element) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void element.requestFullscreen?.().catch(() => undefined);
    }
  }, []);

  return { containerRef, fullscreen, toggleFullscreen };
}

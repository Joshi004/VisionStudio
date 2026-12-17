import { useEffect, useRef } from "react";

/**
 * Makes an element fill the window from where it starts down to the bottom (less a margin), so
 * the Text lab's chat list and thread use the full height whatever sits above them. The height
 * is set as `--fill-height` on the element and follows scrolling and resizing.
 */
export function useFillHeight<T extends HTMLElement>(margin = 24, minimum = 420) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = element.getBoundingClientRect().top + window.scrollY;
        const height = Math.max(window.innerHeight - top - margin, minimum);
        element.style.setProperty("--fill-height", `${height}px`);
      });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
    };
  }, [margin, minimum]);
  return ref;
}

import { useEffect, useRef, useState } from "react";

/**
 * Adds 'reveal-in' class when element is in view (for scroll animations).
 * @param {{ rootMargin?: string, threshold?: number }} options
 */
export function useInView(options = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { rootMargin: options.rootMargin ?? "0px 0px -40px 0px", threshold: options.threshold ?? 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [options.rootMargin, options.threshold]);

  return { ref, inView };
}

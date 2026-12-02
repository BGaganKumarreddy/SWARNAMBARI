import { useEffect, useRef, useState } from 'react';

/**
 * Determines whether the element should start revealed immediately
 * (e.g., SSR, missing IntersectionObserver support, or prefers-reduced-motion).
 */
function shouldStartVisible(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof IntersectionObserver === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Returns true once the element has entered the viewport.
 * Uses a negative bottom rootMargin by default so elements do not reveal
 * prematurely while still just touching the bottom edge of the screen.
 */
export function useRevealOnScroll<T extends HTMLElement = HTMLElement>(
  threshold = 0.15,
  rootMargin = '0px 0px -12% 0px',
): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [isVisible, setIsVisible] = useState(() => shouldStartVisible());

  useEffect(() => {
    const el = ref.current;
    if (!el || isVisible) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold, rootMargin },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin, isVisible]);

  return [ref, isVisible];
}

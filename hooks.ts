import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/* ------------------------------------------------ reduced motion */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}

/* ------------------------------------------------ scroll reveal */
export function useReveal<T extends HTMLElement = HTMLDivElement>(threshold = 0.18) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return ref;
}

/* ------------------------------------------------ scramble decode */
const GLYPHS = "▓▒░<>/\\|=+*#%@$&0123456789ABCDEF";
export function useScramble(text: string, start: boolean, speed = 34) {
  const reduced = usePrefersReducedMotion();
  const [out, setOut] = useState(reduced ? text : "");
  useEffect(() => {
    if (reduced) {
      setOut(text);
      return;
    }
    if (!start) return;
    let frame = 0;
    let raf = 0;
    let last = 0;
    const total = text.length * 4 + 12;
    const tick = (t: number) => {
      if (t - last >= speed) {
        last = t;
        frame++;
        const settled = Math.floor((frame / total) * text.length * 1.35);
        let s = "";
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (ch === " " || ch === "-" || ch === "/") { s += ch; continue; }
          if (i < settled) s += ch;
          else s += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
        setOut(s);
        if (settled >= text.length) { setOut(text); return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, start, speed, reduced]);
  return out;
}

/* ------------------------------------------------ typed log lines */
export function useTypedLines(lines: string[], active: boolean, cps = 140, replayKey = 0) {
  const reduced = usePrefersReducedMotion();
  const [count, setCount] = useState(reduced ? lines.length : 0);
  useEffect(() => {
    if (reduced) { setCount(lines.length); return; }
    if (!active) return;
    setCount(0);
    let i = 0;
    const iv = window.setInterval(() => {
      i += 1;
      setCount(i);
      if (i >= lines.length) window.clearInterval(iv);
    }, cps);
    return () => window.clearInterval(iv);
  }, [active, lines, cps, reduced, replayKey]);
  return count;
}

/* ------------------------------------------------ live telemetry clock */
export function useTelemetry(intervalMs = 420) {
  const [t, setT] = useState({ ms: 7.2, gpu: 61, temp: 58, frame: 0 });
  useEffect(() => {
    let f = 0;
    const iv = window.setInterval(() => {
      f++;
      setT({
        ms: +(6.4 + Math.sin(f / 3.1) * 1.1 + Math.random() * 1.6).toFixed(1),
        gpu: Math.round(58 + Math.sin(f / 4.7) * 9 + Math.random() * 5),
        temp: Math.round(57 + Math.sin(f / 9) * 4 + Math.random() * 2),
        frame: 4120937 + f * 61,
      });
    }, intervalMs);
    return () => window.clearInterval(iv);
  }, [intervalMs]);
  return t;
}

/* ------------------------------------------------ count up */
export function useCountUp(target: number, active: boolean, duration = 1300) {
  const reduced = usePrefersReducedMotion();
  const [v, setV] = useState(reduced ? target : 0);
  useEffect(() => {
    if (reduced) { setV(target); return; }
    if (!active) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      setV(Math.round(target * e));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, active, duration, reduced]);
  return v;
}

/* ------------------------------------------------ in-view flag (for triggering) */
export function useInView<T extends HTMLElement>(threshold = 0.25) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && (setInView(true), io.disconnect())),
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/* ------------------------------------------------ stable memo helper */
export function useStable<T>(factory: () => T): T {
  const ref = useRef<T | null>(null);
  if (ref.current === null) ref.current = factory();
  return useMemo(() => ref.current as T, []);
}

/* ------------------------------------------------ pointer drag value */
export function useDragValue(initial: number) {
  const [value, setValue] = useState(initial);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const setFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setValue(Math.min(0.97, Math.max(0.03, (clientX - r.left) / r.width)));
  }, []);
  useEffect(() => {
    const move = (e: PointerEvent) => { if (dragging.current) setFromClientX(e.clientX); };
    const up = () => { dragging.current = false; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [setFromClientX]);
  const start = useCallback((e: React.PointerEvent) => {
    dragging.current = true;
    setFromClientX(e.clientX);
  }, [setFromClientX]);
  return { value, setValue, trackRef, start };
}

import { useEffect, useRef } from "react";

/** Decorative only: no pointer capture, touch listeners, or business state. */
export function InkAtmosphere({ next = false }: { next?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const layer = ref.current;
    const parent = layer?.parentElement;
    if (!layer || !parent) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const low = navigator.hardwareConcurrency <= 2 || (memory !== undefined && memory <= 2);
    layer.classList.toggle("ink-static", low);
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (next || low || reduced.matches || !fine.matches || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = parent.getBoundingClientRect();
        layer.style.setProperty("--ink-x", ((event.clientX - box.left) / box.width * 5 - 2.5) + "px");
        layer.style.setProperty("--ink-y", ((event.clientY - box.top) / box.height * 3 - 1.5) + "px");
      });
    };
    parent.addEventListener("pointermove", move, { passive: true });
    return () => { parent.removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, [next]);
  return <div ref={ref} className={"ink-atmosphere" + (next ? " ink-atmosphere-next" : "")} aria-hidden="true">
    <i className="ink-paper" /><i className="ink-mountains" /><i className="ink-wash" />
    <i className="ink-fog ink-fog-a" /><i className="ink-fog ink-fog-b" />
  </div>;
}

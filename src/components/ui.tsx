import { CSSProperties, ReactNode } from "react";
import { useReveal, useInView, useCountUp } from "../hooks";

export function Corners({ className = "" }: { className?: string }) {
  return (
    <>
      <i className={`corner tl ${className}`} />
      <i className={`corner tr ${className}`} />
      <i className={`corner bl ${className}`} />
      <i className={`corner br ${className}`} />
    </>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "figure" | "article";
}) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <Tag ref={ref as never} className={`reveal ${className}`} style={{ "--rv-delay": `${delay}ms` } as CSSProperties}>
      {children}
    </Tag>
  );
}

export function SectionHeader({
  index,
  code,
  title,
  lede,
}: {
  index: string;
  code: string;
  title: string;
  lede?: string;
}) {
  const ref = useReveal<HTMLDivElement>(0.3);
  return (
    <div ref={ref} className="reveal mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <div className="flex items-baseline gap-4">
          <span className="section-index text-5xl leading-none lg:text-6xl">{index}</span>
          <span className="mono-label">{code}</span>
        </div>
        <h2 className="line-mask mt-3">
          <span className="font-display text-3xl font-bold uppercase tracking-wide text-bone sm:text-4xl lg:text-5xl">
            {title}
          </span>
        </h2>
      </div>
      {lede && <p className="max-w-md text-sm leading-relaxed text-mute">{lede}</p>}
    </div>
  );
}

export function Stat({ value, suffix, label, active }: { value: number; suffix: string; label: string; active: boolean }) {
  const v = useCountUp(value, active);
  return (
    <div className="border-l-2 border-line pl-4 transition-colors duration-300 hover:border-sodium">
      <div className="font-display text-3xl font-bold text-sodium-hot tabular-nums">
        {v}
        <span className="text-lg text-sodium">{suffix}</span>
      </div>
      <div className="mono-label mt-1">{label}</div>
    </div>
  );
}

export function InViewTrigger({ children, render }: { children?: ReactNode; render: (inView: boolean) => ReactNode }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.2);
  return (
    <div ref={ref}>
      {render(inView)}
      {children}
    </div>
  );
}

export function Tag({ children, tone = "mute" }: { children: ReactNode; tone?: "mute" | "sodium" | "teal" | "danger" }) {
  const tones = {
    mute: "border-line text-mute",
    sodium: "border-sodium/50 text-sodium-hot",
    teal: "border-teal-g/50 text-teal-g",
    danger: "border-danger/50 text-danger",
  } as const;
  return (
    <span className={`inline-block border px-2 py-0.5 font-mono text-[0.6rem] uppercase tracking-[0.14em] ${tones[tone]}`}>
      {children}
    </span>
  );
}

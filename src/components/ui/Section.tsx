import type { ReactNode } from "react";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>;
}

type SectionHeaderProps = {
  /** Timecode-style index, e.g. "01". */
  index: string;
  label: string;
  title: ReactNode;
  intro?: ReactNode;
  tone?: "dark" | "light";
  className?: string;
};

/** Consistent section opener: mono label row, display heading, optional intro. */
export function SectionHeader({ index, label, title, intro, tone = "dark", className = "" }: SectionHeaderProps) {
  const muted = tone === "dark" ? "text-mute" : "text-ink/60";
  return (
    <header className={`reveal grid gap-8 lg:grid-cols-12 lg:gap-12 ${className}`}>
      <p className={`eyebrow flex items-center gap-3 lg:col-span-3 lg:pt-3 ${muted}`}>
        <span className="text-tally-text">{index}</span>
        <span aria-hidden className="h-px w-8 bg-current opacity-40" />
        {label}
      </p>
      <div className="lg:col-span-9">
        <h2 className="display text-[clamp(2.25rem,5.2vw,4.5rem)] text-balance">{title}</h2>
        {intro ? <p className={`mt-6 max-w-2xl text-lg leading-relaxed ${muted}`}>{intro}</p> : null}
      </div>
    </header>
  );
}

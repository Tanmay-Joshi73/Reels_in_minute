import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

type Variant = "primary" | "ghost" | "light";

const styles: Record<Variant, string> = {
  primary: "bg-tally text-ink font-semibold hover:bg-[#ff7d3b]",
  ghost: "border border-line-strong text-bone hover:border-bone hover:bg-white/[0.04]",
  light: "bg-ink text-bone hover:bg-ink-3",
};

type Props = {
  href: string;
  children: ReactNode;
  variant?: Variant;
  external?: boolean;
  className?: string;
};

export function ButtonLink({ href, children, variant = "primary", external = false, className = "" }: Props) {
  const cls = `group inline-flex h-12 items-center gap-2.5 rounded-full px-6 text-[0.95rem] font-medium transition-colors duration-300 ${styles[variant]} ${className}`;
  const icon = (
    <ArrowUpRight
      aria-hidden
      className="size-4 transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
    />
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
        {icon}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {children}
      {icon}
    </Link>
  );
}

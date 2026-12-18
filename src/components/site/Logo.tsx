import Image from "next/image";
import Link from "next/link";

export function Logo({
  className = "",
  imageClassName = "h-8 w-auto sm:h-9",
  priority = false,
}: { className?: string; imageClassName?: string; priority?: boolean }) {
  return (
    <Link href="/" aria-label="Reels in Minutes, home" className={`inline-flex shrink-0 ${className}`}>
      <Image
        src="/images/logo-reels-in-minutes.png"
        alt="Reels in Minutes"
        width={922}
        height={405}
        preload={priority}
        className={imageClassName}
      />
    </Link>
  );
}

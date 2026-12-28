import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary text-base font-bold text-white shadow-sm">
        B
        <span className="absolute -right-1.5 -top-1.5 size-4 rounded-full bg-secondary" />
        <span className="absolute -bottom-2 -left-1 size-5 rounded-full bg-accent/70" />
        <span className="relative z-10">B</span>
      </span>
      <span className={cn("text-lg font-bold tracking-tight", light ? "text-white" : "text-primary")}>
        Bechedaw<span className="text-secondary">.com</span>
      </span>
    </Link>
  );
}

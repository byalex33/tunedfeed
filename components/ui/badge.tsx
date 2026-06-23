import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-white/10 bg-white/[0.055] px-3 py-1 text-xs font-bold text-muted-foreground shadow-sm shadow-black/20 backdrop-blur",
        className,
      )}
      {...props}
    />
  );
}

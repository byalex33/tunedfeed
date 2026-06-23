import { cn } from "@/lib/utils";

type ProgressProps = {
  value: number;
  className?: string;
};

export function Progress({ value, className }: ProgressProps) {
  const boundedValue = Math.max(0, Math.min(100, value));

  return (
    <div
      className={cn(
        "h-2.5 overflow-hidden rounded-full border border-white/10 bg-black/35 shadow-inner shadow-black/60",
        className,
      )}
    >
      <div
        className="h-full rounded-full bg-[linear-gradient(90deg,var(--primary),var(--accent))] shadow-[0_0_22px_var(--ember)] transition-all duration-500"
        style={{ width: `${boundedValue}%` }}
      />
    </div>
  );
}

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children: ReactNode;
};

const variants: Record<ButtonVariant, string> = {
  default:
    "border border-primary/40 bg-[linear-gradient(135deg,var(--primary),oklch(0.52_0.24_24))] text-primary-foreground shadow-[0_18px_44px_-22px_var(--primary)] hover:brightness-110",
  secondary:
    "border border-white/10 bg-secondary/90 text-secondary-foreground shadow-sm shadow-black/30 hover:bg-secondary",
  outline:
    "border border-white/[0.12] bg-white/[0.03] text-foreground shadow-sm shadow-black/20 hover:border-primary/40 hover:bg-primary/10 hover:text-white",
  ghost:
    "text-muted-foreground hover:bg-white/[0.05] hover:text-foreground",
  destructive:
    "border border-destructive/45 bg-destructive/15 text-destructive-foreground shadow-sm shadow-black/25 hover:bg-destructive/25",
};

export function Button({
  className,
  variant = "default",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-bold tracking-[-0.01em] transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

import { Button } from "@/components/ui/button";
import type { Signal } from "@/lib/recommendations";

const actions: Array<{
  signal: Signal;
  label: string;
  help: string;
  icon: string;
  variant: "default" | "secondary" | "outline" | "destructive";
}> = [
  { signal: "dislike", label: "Nope", help: "bury similar", icon: "✕", variant: "destructive" },
  { signal: "skip", label: "Skip", help: "neutral", icon: "⏭", variant: "outline" },
  { signal: "save", label: "Save", help: "watch later", icon: "▣", variant: "secondary" },
  { signal: "like", label: "Like", help: "boost taste", icon: "♥", variant: "default" },
];

export function ActionBar({ onSignal }: { onSignal: (signal: Signal) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {actions.map((action) => (
        <Button
          key={action.signal}
          variant={action.variant}
          className="h-auto min-h-14 flex-col gap-0.5 rounded-2xl px-3 py-3"
          onClick={() => onSignal(action.signal)}
          aria-label={`${action.label}: ${action.help}`}
        >
          <span className="text-lg leading-none" aria-hidden>
            {action.icon}
          </span>
          <span>{action.label}</span>
          <span className="text-[10px] font-semibold opacity-65">{action.help}</span>
        </Button>
      ))}
    </div>
  );
}

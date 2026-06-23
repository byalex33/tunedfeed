import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { Video } from "@/lib/videos";
import { cn } from "@/lib/utils";

type VideoPlayerCardProps = {
  compact?: boolean;
  onBlockTag?: (tag: string) => void;
  onPreferTag?: (tag: string) => void;
  video: Video;
};

export function VideoPlayerCard({
  compact = false,
  onBlockTag,
  onPreferTag,
  video,
}: VideoPlayerCardProps) {
  const href = video.youtubeUrl ?? `https://www.youtube.com/watch?v=${video.id}`;
  const isYouTube = Boolean(video.youtubeUrl);

  const thumbnail = (
    <div className={`relative aspect-video shrink-0 overflow-hidden bg-gradient-to-br ${video.color}`}>
      {video.thumbnailUrl ? (
        <img
          src={video.thumbnailUrl}
          alt={video.title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_28%_20%,rgba(255,255,255,0.24),transparent_26%),radial-gradient(circle_at_80%_10%,rgba(255,255,255,0.12),transparent_24%)]" />
      )}

      {/* Bottom scrim for title legibility */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_28%,rgba(0,0,0,0.88)_100%)]" />

      {/* Top-left: duration + Short */}
      <div className="absolute left-3 top-3 flex gap-1.5">
        <Badge className="border-white/15 bg-black/50 text-[10px] text-white backdrop-blur-sm">
          {video.duration}
        </Badge>
        {video.isShort ? (
          <Badge className="border-primary/40 bg-primary/25 text-[10px] text-white backdrop-blur-sm">
            Short
          </Badge>
        ) : null}
      </div>

      {/* Top-right: category */}
      <div className="absolute right-3 top-3">
        <Badge className="border-white/15 bg-black/50 text-[10px] text-white backdrop-blur-sm">
          {video.category}
        </Badge>
      </div>

      {/* Play button */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="grid size-[3.75rem] place-items-center rounded-full border border-white/25 bg-black/50 shadow-[0_0_48px_-10px_var(--primary)] backdrop-blur-sm transition-all duration-200 group-hover:scale-110 group-hover:shadow-[0_0_72px_-8px_var(--primary)]">
          <span className="ml-1 h-0 w-0 border-y-[11px] border-l-[18px] border-y-transparent border-l-white" />
        </div>
      </div>

      {/* Bottom: title + creator overlaid */}
      <div className="absolute inset-x-0 bottom-0 px-4 pb-4 pt-12">
        <h2
          className={cn(
            "font-black leading-tight tracking-[-0.04em] text-white",
            compact ? "line-clamp-2 text-[1.05rem]" : "line-clamp-3 text-xl",
          )}
        >
          {video.title}
        </h2>
        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-white/65">
          <span>{video.creator}</span>
          <span className="text-white/30">·</span>
          <span>{video.publishedAt}</span>
          {isYouTube ? (
            <>
              <span className="text-white/30">·</span>
              <span className="text-white/50">YouTube ↗</span>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <Card className={cn("group overflow-hidden", compact && "flex h-full flex-col")}>
      {isYouTube ? (
        <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${video.title} on YouTube`}>
          {thumbnail}
        </a>
      ) : (
        thumbnail
      )}

      <CardContent
        className={cn(
          "flex flex-col gap-3",
          compact ? "min-h-0 flex-1 overflow-hidden p-4" : "p-5",
        )}
      >
        <p
          className={cn(
            "text-sm leading-6 text-muted-foreground",
            compact ? "line-clamp-2" : "line-clamp-4",
          )}
        >
          {video.description}
        </p>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <Stat label="views" value={video.views} />
          {video.likes ? (
            <>
              <span className="text-white/15">·</span>
              <Stat label="likes" value={video.likes} />
            </>
          ) : null}
          {video.subscribers ? (
            <>
              <span className="text-white/15">·</span>
              <Stat label="subs" value={video.subscribers} />
            </>
          ) : null}
        </div>

        <div className={cn("flex flex-wrap gap-1.5", compact && "max-h-14 overflow-hidden")}>
          {video.tags.map((tag) => (
            <TagPill
              key={tag}
              onBlockTag={onBlockTag}
              onPreferTag={onPreferTag}
              tag={tag}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <span className="font-bold text-foreground">{value}</span>
      {" "}
      {label}
    </span>
  );
}

function TagPill({
  onBlockTag,
  onPreferTag,
  tag,
}: {
  onBlockTag?: (tag: string) => void;
  onPreferTag?: (tag: string) => void;
  tag: string;
}) {
  if (!onBlockTag && !onPreferTag) {
    return <Badge>#{tag}</Badge>;
  }

  return (
    <span className="inline-flex overflow-hidden rounded-full border border-white/10 bg-white/[0.045] text-xs font-bold text-muted-foreground">
      {onPreferTag ? (
        <button
          aria-label={`Add ${tag} to liked tags`}
          className="px-3 py-1.5 transition-colors hover:bg-primary/10 hover:text-primary"
          onClick={() => onPreferTag(tag)}
          type="button"
        >
          #{tag}
        </button>
      ) : (
        <span className="px-3 py-1.5">#{tag}</span>
      )}
      {onBlockTag ? (
        <button
          aria-label={`Hide videos tagged ${tag}`}
          className="border-l border-white/10 px-2.5 py-1.5 text-destructive transition-colors hover:bg-destructive/10"
          onClick={() => onBlockTag(tag)}
          type="button"
        >
          ×
        </button>
      ) : null}
    </span>
  );
}

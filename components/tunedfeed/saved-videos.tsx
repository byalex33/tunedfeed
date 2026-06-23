import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { Video } from "@/lib/videos";

export function SavedVideos({ videos }: { videos: Video[] }) {
  return (
    <Card>
      <CardHeader>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-primary/85">
          Watch shelf
        </p>
        <h2 className="text-2xl font-black tracking-[-0.04em]">Saved videos</h2>
      </CardHeader>
      <CardContent>
        {videos.length > 0 ? (
          <ul className="space-y-3">
            {videos.map((video) => (
              <li
                key={video.id}
                className="group overflow-hidden rounded-[1.25rem] border border-white/10 bg-black/25 transition hover:border-primary/30"
              >
                <a
                  href={video.youtubeUrl ?? `https://www.youtube.com/watch?v=${video.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grid grid-cols-[88px_minmax(0,1fr)]"
                >
                  <div className={`relative min-h-20 bg-gradient-to-br ${video.color}`}>
                    {video.thumbnailUrl ? (
                      <img
                        src={video.thumbnailUrl}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover opacity-80"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-black/20" />
                  </div>
                  <div className="min-w-0 p-3">
                    <p className="line-clamp-2 text-sm font-bold text-white group-hover:text-primary">
                      {video.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{video.creator}</p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/20 p-4 text-sm leading-6 text-muted-foreground">
            Hit Save while training or ranking to build a watch-later shelf.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

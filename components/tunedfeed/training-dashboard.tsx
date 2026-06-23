"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { InsightPanel } from "@/components/tunedfeed/insight-panel";
import { PreferenceManager } from "@/components/tunedfeed/preference-manager";
import { SavedVideos } from "@/components/tunedfeed/saved-videos";
import { useTrainingStore } from "@/components/tunedfeed/use-training-store";
import { VideoPlayerCard } from "@/components/tunedfeed/video-player-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  filterBlockedVideos,
  profileToSearchQuery,
  scoreVideo,
  type Signal,
} from "@/lib/recommendations";
import type { Video } from "@/lib/videos";
import { cn } from "@/lib/utils";

type TrainingBatchResponse = {
  baseQuery?: string;
  videos: Video[];
  nextPageToken?: string;
  query?: string;
};

type VideoLookupResponse = {
  error?: string;
  video?: Video;
};

const swipeActions: Array<{
  signal: Signal;
  label: string;
  help: string;
  icon: string;
  variant: "default" | "secondary" | "outline" | "destructive";
}> = [
  {
    signal: "dislike",
    label: "Nope",
    help: "less like this",
    icon: "✕",
    variant: "destructive",
  },
  { signal: "skip", label: "Skip", help: "not sure", icon: "⏭", variant: "outline" },
  {
    signal: "save",
    label: "Save",
    help: "watch later",
    icon: "▣",
    variant: "secondary",
  },
  { signal: "like", label: "Like", help: "more like this", icon: "♥", variant: "default" },
];

export function TrainingDashboard({ videos }: { videos: Video[] }) {
  const {
    addPreference,
    blockTag,
    hasLoaded,
    removePreference,
    resetTraining,
    signalVideo,
    state,
    toggleShorts,
    unblockTag,
  } = useTrainingStore();
  const { blockedTags, lastSignal, profile, savedIds, showShorts, trainedIds } = state;
  const [loadedVideos, setLoadedVideos] = useState<Video[]>([]);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [exhaustedQuery, setExhaustedQuery] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{
    baseQuery: string;
    nextPageToken?: string;
    page: number;
    query: string;
  } | null>(null);
  const inFlightRef = useRef(false);

  const profileQuery = useMemo(
    () => profileToSearchQuery(profile, blockedTags),
    [blockedTags, profile],
  );
  const trainingVideos = useMemo(
    () => mergeVideos(videos, loadedVideos),
    [loadedVideos, videos],
  );
  const canFetchMore = exhaustedQuery !== profileQuery;

  const filteredVideos = useMemo(() => {
    const visibleVideos = filterBlockedVideos(trainingVideos, blockedTags);
    return showShorts ? visibleVideos : visibleVideos.filter((video) => !video.isShort);
  }, [blockedTags, showShorts, trainingVideos]);

  const remainingVideos = useMemo(() => {
    return filteredVideos
      .filter((video) => !trainedIds.includes(video.id))
      .sort((a, b) => scoreVideo(profile, b) - scoreVideo(profile, a));
  }, [profile, trainedIds, filteredVideos]);

  useEffect(() => {
    if (!hasLoaded || !canFetchMore || inFlightRef.current || remainingVideos.length > 5) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const cursorMatchesQuery = cursor?.baseQuery === profileQuery;
    const nextPage = cursorMatchesQuery ? cursor.page : 0;
    const excludeIds = Array.from(
      new Set([...trainingVideos.map((video) => video.id), ...trainedIds]),
    );

    inFlightRef.current = true;
    queueMicrotask(() => {
      if (!cancelled) setIsFetchingMore(true);
    });

    fetch("/api/training", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        excludeIds,
        maxResults: 24,
        page: nextPage,
        pageToken: cursorMatchesQuery ? cursor.nextPageToken : undefined,
        profile,
        query: profileQuery,
        searchQuery: cursorMatchesQuery && cursor.nextPageToken ? cursor.query : undefined,
      }),
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((data: TrainingBatchResponse | Video[]) => {
        if (cancelled) return;

        const batchVideos = Array.isArray(data) ? data : data.videos ?? [];
        const nextPageToken = Array.isArray(data) ? undefined : data.nextPageToken;
        const baseQuery = Array.isArray(data) ? profileQuery : data.baseQuery ?? profileQuery;
        const query = Array.isArray(data) ? profileQuery : data.query ?? profileQuery;

        if (batchVideos.length === 0 && !nextPageToken) {
          setExhaustedQuery(profileQuery);
          return;
        }

        setLoadedVideos((current) => mergeVideos(current, batchVideos));
        setCursor({ baseQuery, nextPageToken, page: nextPage + 1, query });
      })
      .catch((error: unknown) => {
        if (
          !cancelled &&
          !(error instanceof DOMException && error.name === "AbortError")
        ) {
          setExhaustedQuery(profileQuery);
        }
      })
      .finally(() => {
        inFlightRef.current = false;
        if (!cancelled) setIsFetchingMore(false);
      });

    return () => {
      cancelled = true;
      inFlightRef.current = false;
      controller.abort();
    };
  }, [
    canFetchMore,
    cursor,
    hasLoaded,
    profile,
    profileQuery,
    remainingVideos.length,
    trainedIds,
    trainingVideos,
  ]);

  const currentVideo = remainingVideos[0];
  const nextVideo = remainingVideos[1];
  const savedVideos = filterBlockedVideos(trainingVideos, blockedTags).filter((video) =>
    savedIds.includes(video.id),
  );
  const shortsCount = trainingVideos.filter((v) => v.isShort).length;

  function handleSeedVideo(video: Video) {
    setLoadedVideos((current) => mergeVideos(current, [video]));
    signalVideo(video, "like");
  }

  if (!hasLoaded) {
    return <TrainingLoadingState />;
  }

  return (
    <section className="space-y-8">
      <TrainingControlBar
        blockedCount={blockedTags.length}
        isFetchingMore={isFetchingMore}
        loadedCount={trainingVideos.length}
        profileQuery={profileQuery}
        remainingCount={remainingVideos.length}
        savedCount={savedIds.length}
        trainedCount={trainedIds.length}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-5">
          {currentVideo ? (
            <SwipeDeck
              currentVideo={currentVideo}
              nextVideo={nextVideo}
              onBlockTag={blockTag}
              onPreferTag={(tag) => addPreference("tag", tag)}
              onSignal={(signal) => signalVideo(currentVideo, signal)}
              showShorts={showShorts}
              shortsCount={shortsCount}
              onToggleShorts={toggleShorts}
              remainingCount={remainingVideos.length}
            />
          ) : isFetchingMore ? (
            <MoreTrainingLoadingState />
          ) : (
            <CompletionState onReset={resetTraining} />
          )}

          {lastSignal ? (
            <div className="overflow-hidden rounded-[1.5rem] border border-primary/25 bg-[linear-gradient(135deg,rgba(255,0,0,0.12),rgba(255,255,255,0.035))] p-4 shadow-[0_20px_60px_-42px_var(--primary)]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.24em] text-primary/90">
                    Profile updated
                  </p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Last swipe: <span className="font-bold text-white">{signalCopy(lastSignal)}</span>. Your feed weights changed instantly.
                  </p>
                </div>
                <Link
                  className="inline-flex h-10 items-center justify-center rounded-full border border-primary/30 bg-primary/10 px-4 text-sm font-black text-primary transition hover:bg-primary/20"
                  href="/for-you"
                >
                  View For You →
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">
          <SeedVideoForm onSeedVideo={handleSeedVideo} trainedIds={trainedIds} />
          <InsightPanel
            profile={profile}
            trainedCount={trainedIds.length}
            totalCount={trainingVideos.length}
          />
          <PreferenceManager
            blockedTags={blockedTags}
            onAddPreference={addPreference}
            onBlockTag={blockTag}
            onRemovePreference={removePreference}
            onUnblockTag={unblockTag}
            profile={profile}
            videos={trainingVideos}
          />
          <SavedVideos videos={savedVideos} />
        </aside>
      </div>
    </section>
  );
}

function TrainingControlBar({
  blockedCount,
  isFetchingMore,
  loadedCount,
  profileQuery,
  remainingCount,
  savedCount,
  trainedCount,
}: {
  blockedCount: number;
  isFetchingMore: boolean;
  loadedCount: number;
  profileQuery: string;
  remainingCount: number;
  savedCount: number;
  trainedCount: number;
}) {
  const stats = [
    { label: "Swipes", value: trainedCount },
    { label: "In queue", value: remainingCount },
    { label: "Loaded", value: loadedCount },
    { label: "Saved", value: savedCount },
  ];

  return (
    <div className="grid gap-4 rounded-[2rem] border border-white/10 bg-black/30 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.28em] text-primary/90">
          Training cockpit
        </p>
        <h2 className="mt-2 text-3xl font-black tracking-[-0.055em] text-white sm:text-4xl">
          Feed the engine with intent.
        </h2>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-muted-foreground">
          <Badge className="border-primary/20 bg-primary/10 text-primary">
            Query: {profileQuery || "broad discovery"}
          </Badge>
          <Badge>{isFetchingMore ? "Fetching fresh videos" : "Trainer ready"}</Badge>
          <Badge>{blockedCount} hidden tags</Badge>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[520px]">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-[1.25rem] border border-white/10 bg-white/[0.045] p-4">
            <p className="text-3xl font-black tracking-[-0.06em] text-white">{stat.value}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
              {stat.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function SeedVideoForm({
  onSeedVideo,
  trainedIds,
}: {
  onSeedVideo: (video: Video) => void;
  trainedIds: string[];
}) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [importedVideo, setImportedVideo] = useState<Video | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedUrl = url.trim();
    if (!trimmedUrl || status === "loading") return;

    setStatus("loading");
    setMessage(null);
    setImportedVideo(null);

    try {
      const response = await fetch("/api/videos/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmedUrl }),
      });
      const data = (await response.json()) as VideoLookupResponse;

      if (!response.ok || !data.video) {
        throw new Error(data.error ?? "Could not import that video.");
      }

      if (trainedIds.includes(data.video.id)) {
        setStatus("error");
        setMessage("Your profile has already learned from that video.");
        return;
      }

      onSeedVideo(data.video);
      setImportedVideo(data.video);
      setUrl("");
      setStatus("success");
      setMessage(`Added “${data.video.title}” as a Like signal.`);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Could not import that video.");
    }
  }

  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.075),rgba(255,255,255,0.025))] p-5 shadow-2xl shadow-black/30 backdrop-blur-xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-primary/85">
            Seed taste
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-[-0.04em]">Start from a link</h2>
        </div>
        <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1 text-xs font-bold text-muted-foreground">
          + Like
        </span>
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Paste any public YouTube URL and TunedFeed will treat it as a positive taste signal.
      </p>

      <form className="mt-5 space-y-3" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="seed-video-url">
          YouTube video link
        </label>
        <input
          id="seed-video-url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://www.youtube.com/watch?v=…"
          className="h-12 w-full rounded-full border border-white/10 bg-black/30 px-4 text-sm text-white outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
        />
        <Button className="w-full" disabled={status === "loading" || !url.trim()} type="submit">
          {status === "loading" ? "Importing signal…" : "Add as liked video"}
        </Button>
      </form>

      {message ? (
        <div
          className={cn(
            "mt-4 rounded-[1.2rem] border px-4 py-3 text-sm leading-6",
            status === "success"
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-destructive/30 bg-destructive/10 text-destructive-foreground",
          )}
        >
          {message}
        </div>
      ) : null}

      {importedVideo ? (
        <div className="mt-4 overflow-hidden rounded-[1.25rem] border border-white/10 bg-black/25">
          <div className={`h-24 bg-gradient-to-br ${importedVideo.color}`}>
            {importedVideo.thumbnailUrl ? (
              <img
                src={importedVideo.thumbnailUrl}
                alt=""
                className="h-full w-full object-cover opacity-80"
              />
            ) : null}
          </div>
          <div className="p-3">
            <p className="line-clamp-2 font-bold text-white">{importedVideo.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {importedVideo.creator} • {importedVideo.category}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SwipeDeck({
  currentVideo,
  nextVideo,
  onBlockTag,
  onPreferTag,
  onSignal,
  showShorts,
  shortsCount,
  onToggleShorts,
  remainingCount,
}: {
  currentVideo: Video;
  nextVideo?: Video;
  onBlockTag: (tag: string) => void;
  onPreferTag: (tag: string) => void;
  onSignal: (signal: Signal) => void;
  showShorts: boolean;
  shortsCount: number;
  onToggleShorts: () => void;
  remainingCount: number;
}) {
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [dragX, setDragX] = useState(0);
  const swipeIntent = dragX > 48 ? "like" : dragX < -48 ? "dislike" : null;

  function finishDrag() {
    if (dragX > 110) {
      onSignal("like");
    } else if (dragX < -110) {
      onSignal("dislike");
    }

    setDragX(0);
    setDragStartX(null);
  }

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.075),rgba(255,255,255,0.025))] p-4 shadow-[0_32px_120px_-70px_var(--primary)] backdrop-blur-xl sm:p-6">
      <div className="absolute inset-x-10 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--primary),transparent)]" />
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.3em] text-primary/90">
            Swipe trainer
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-[-0.055em] text-white sm:text-4xl">
            Tinder-style taste training
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Drag the card, use the controls, or tune individual tags. The profile updates on every move.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <Badge className="border-primary/20 bg-primary/10 text-primary">
            {remainingCount} cards queued
          </Badge>
          <Badge>{currentVideo.category}</Badge>
          {shortsCount > 0 ? (
            <button
              type="button"
              onClick={onToggleShorts}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-black transition-colors",
                showShorts
                  ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
                  : "border-white/10 bg-black/25 text-muted-foreground hover:bg-white/[0.06]",
              )}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  showShorts ? "bg-primary shadow-[0_0_12px_var(--primary)]" : "bg-muted-foreground/40",
                )}
              />
              Shorts {showShorts ? "on" : "off"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="relative mx-auto h-[560px] max-w-3xl overflow-hidden sm:h-[660px]">
        {nextVideo ? <StackPreview video={nextVideo} /> : null}
        <div
          className="absolute inset-x-0 top-0 z-10 mx-auto h-full max-w-2xl touch-pan-y select-none cursor-grab active:cursor-grabbing"
          style={{
            transform: `translateX(${dragX}px) rotate(${dragX / 18 - 1}deg)`,
            transition: dragStartX === null ? "transform 220ms ease" : undefined,
          }}
          onPointerDown={(event) => {
            setDragStartX(event.clientX);
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (dragStartX === null) {
              return;
            }

            setDragX(event.clientX - dragStartX);
          }}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          {swipeIntent === "dislike" ? (
            <div className="pointer-events-none absolute left-6 top-8 z-20 rotate-[-12deg] rounded-2xl border-4 border-destructive bg-black/60 px-5 py-2 text-2xl font-black uppercase tracking-widest text-destructive-foreground shadow-2xl backdrop-blur">
              Nope
            </div>
          ) : null}
          {swipeIntent === "like" ? (
            <div className="pointer-events-none absolute right-6 top-8 z-20 rotate-12 rounded-2xl border-4 border-primary bg-black/60 px-5 py-2 text-2xl font-black uppercase tracking-widest text-primary shadow-2xl backdrop-blur">
              Like
            </div>
          ) : null}
          <div className="h-full rounded-[2rem] border border-primary/25 bg-black/35 p-2 shadow-[0_28px_90px_-42px_var(--primary)]">
            <VideoPlayerCard
              compact
              onBlockTag={onBlockTag}
              onPreferTag={onPreferTag}
              video={currentVideo}
            />
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {swipeActions.map((action) => (
          <Button
            key={action.signal}
            variant={action.variant}
            className="h-16 flex-col gap-0 rounded-[1.25rem]"
            onClick={() => onSignal(action.signal)}
            aria-label={`${action.label}: ${action.help}`}
          >
            <span className="text-xl leading-none" aria-hidden>
              {action.icon}
            </span>
            <span>{action.label}</span>
            <span className="text-[11px] font-semibold opacity-65">{action.help}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

function StackPreview({ video }: { video: Video }) {
  return (
    <div className="absolute inset-x-6 top-10 z-0 rotate-3 scale-95 opacity-45 blur-[0.25px] sm:inset-x-14">
      <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-black/35 shadow-xl">
        <div className={`aspect-video bg-gradient-to-br ${video.color}`}>
          {video.thumbnailUrl ? (
            <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover opacity-70" />
          ) : null}
        </div>
        <div className="space-y-2 p-5">
          <div className="h-5 w-3/4 rounded-full bg-white/10" />
          <div className="h-4 w-1/2 rounded-full bg-white/10" />
        </div>
      </div>
    </div>
  );
}

function CompletionState({ onReset }: { onReset: () => void }) {
  return (
    <div className="grid min-h-[540px] place-items-center rounded-[2rem] border border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.075),rgba(255,255,255,0.025))] p-8 text-center shadow-2xl shadow-black/30 backdrop-blur-xl">
      <div className="max-w-md">
        <p className="text-6xl">🎛️</p>
        <h2 className="mt-5 text-4xl font-black tracking-[-0.055em] text-white">Caught up for now</h2>
        <p className="mt-3 leading-7 text-muted-foreground">
          We could not find a fresh training video right now. Your taste profile keeps all previous signals.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={onReset}>Train another profile</Button>
          <Link
            href="/for-you"
            className="inline-flex h-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-5 text-sm font-bold text-white transition hover:bg-white/[0.08]"
          >
            View For You
          </Link>
        </div>
      </div>
    </div>
  );
}

function MoreTrainingLoadingState() {
  return (
    <div className="grid min-h-[540px] place-items-center rounded-[2rem] border border-white/10 bg-black/30 p-8 text-center text-muted-foreground shadow-2xl shadow-black/30 backdrop-blur-xl">
      <div className="space-y-4">
        <div className="mx-auto grid size-16 place-items-center rounded-3xl border border-primary/20 bg-primary/10 text-3xl shadow-[0_0_40px_-18px_var(--primary)]">
          🔎
        </div>
        <h2 className="text-3xl font-black tracking-[-0.05em] text-white">Finding more videos…</h2>
        <p>Pulling a fresh YouTube batch so training can keep going.</p>
      </div>
    </div>
  );
}

function TrainingLoadingState() {
  return (
    <div className="grid min-h-[540px] place-items-center rounded-[2rem] border border-white/10 bg-black/30 p-8 text-center text-muted-foreground shadow-2xl shadow-black/30 backdrop-blur-xl">
      <div className="space-y-3">
        <div className="mx-auto size-12 animate-pulse rounded-full bg-primary shadow-[0_0_40px_var(--primary)]" />
        <p className="font-bold text-white">Loading your taste profile…</p>
      </div>
    </div>
  );
}

function mergeVideos(current: Video[], incoming: Video[]) {
  const seen = new Set(current.map((video) => video.id));
  const merged = [...current];

  for (const video of incoming) {
    if (seen.has(video.id)) continue;
    seen.add(video.id);
    merged.push(video);
  }

  return merged;
}

function signalCopy(signal: Signal) {
  const labels: Record<Signal, string> = {
    dislike: "Nope",
    like: "Like",
    save: "Save",
    skip: "Skip",
  };

  return labels[signal];
}

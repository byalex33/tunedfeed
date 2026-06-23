"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionBar } from "@/components/tunedfeed/action-bar";
import { PreferenceManager } from "@/components/tunedfeed/preference-manager";
import { useTrainingStore } from "@/components/tunedfeed/use-training-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  favoriteEntries,
  positiveSignalCount,
  profileToSearchQuery,
  rankVideos,
  totalSignalCount,
} from "@/lib/recommendations";
import type { Signal, ScoredVideo } from "@/lib/recommendations";
import type { Video } from "@/lib/videos";
import { cn } from "@/lib/utils";

type SortMetric = "match" | "views" | "likes" | "subscribers";

const sortOptions: Array<{ metric: SortMetric; label: string; description: string }> = [
  { metric: "match", label: "Algo match", description: "taste fit" },
  { metric: "views", label: "Views", description: "popular videos" },
  { metric: "likes", label: "Likes", description: "high approval" },
  { metric: "subscribers", label: "Subs", description: "large channels" },
];

type RecommendationsResponse = { videos: Video[]; nextPageToken?: string };

export function RecommendationsDashboard() {
  const {
    addPreference,
    blockTag,
    hasLoaded,
    removePreference,
    resetTraining,
    signalVideo,
    state,
    unblockTag,
  } = useTrainingStore();
  const [videos, setVideos] = useState<Video[]>([]);
  const [fetching, setFetching] = useState(false);
  const [activeSorts, setActiveSorts] = useState<SortMetric[]>(["match"]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [refreshKey, setRefreshKey] = useState(0);
  const pageTokenRef = useRef<string | undefined>(undefined);
  const lastQueryRef = useRef("");
  const inFlightRef = useRef(false);

  const trainedCount = totalSignalCount(state.profile);
  const positiveCount = positiveSignalCount(state.profile);
  const favoriteCategories = useMemo(
    () => favoriteEntries(state.profile.categories),
    [state.profile.categories],
  );
  const favoriteTags = useMemo(
    () => favoriteEntries(state.profile.tags, 6),
    [state.profile.tags],
  );
  const hasTasteSignals = positiveCount > 0 || favoriteCategories.length > 0 || favoriteTags.length > 0;

  const query = useMemo(
    () => (hasLoaded ? profileToSearchQuery(state.profile, state.blockedTags) : ""),
    [hasLoaded, state.blockedTags, state.profile],
  );

  useEffect(() => {
    if (!hasLoaded || !query || inFlightRef.current) return;

    let cancelled = false;

    if (lastQueryRef.current !== query) {
      pageTokenRef.current = undefined;
      lastQueryRef.current = query;
      setNextPageToken(undefined);
    }

    inFlightRef.current = true;
    queueMicrotask(() => {
      if (!cancelled) setFetching(true);
    });

    const url = new URL("/api/recommendations", window.location.origin);
    url.searchParams.set("q", query);
    if (pageTokenRef.current) url.searchParams.set("pageToken", pageTokenRef.current);

    fetch(url.toString())
      .then((r) => r.json())
      .then((data: RecommendationsResponse | Video[]) => {
        if (!cancelled) {
          setVideos(Array.isArray(data) ? data : data.videos ?? []);
          setNextPageToken(Array.isArray(data) ? undefined : data.nextPageToken);
        }
      })
      .catch(() => {})
      .finally(() => {
        inFlightRef.current = false;
        if (!cancelled) setFetching(false);
      });

    return () => {
      cancelled = true;
      inFlightRef.current = false;
    };
  }, [hasLoaded, query, refreshKey]);

  function handleRefresh() {
    pageTokenRef.current = nextPageToken;
    setRefreshKey((k) => k + 1);
  }

  const rankedVideos = useMemo(
    () => rankVideos(state.profile, videos, state.blockedTags, state.ratedVideos),
    [state.blockedTags, state.profile, state.ratedVideos, videos],
  );
  const filteredRanked = state.showShorts
    ? rankedVideos
    : rankedVideos.filter((item) => !item.video.isShort);
  const unseenRanked = filteredRanked.filter(
    (item) => !state.trainedIds.includes(item.video.id),
  );
  const strongestPicks = unseenRanked.filter((item) => item.score > 0);
  const sortedPicks = useMemo(
    () => sortRecommendations(strongestPicks.length > 0 ? strongestPicks : unseenRanked, activeSorts),
    [activeSorts, unseenRanked, strongestPicks],
  );
  const picks = sortedPicks.slice(0, 8);
  const topPick = picks[0];

  function toggleSort(metric: SortMetric) {
    setActiveSorts((currentSorts) =>
      currentSorts.includes(metric)
        ? currentSorts.filter((currentMetric) => currentMetric !== metric)
        : [...currentSorts, metric],
    );
  }

  if (!hasLoaded) {
    return <FeedLoadingState title="Loading your signal profile…" description="Reading local training state." />;
  }

  if (!hasTasteSignals) {
    return <NeedsTrainingState trainedCount={trainedCount} onReset={resetTraining} />;
  }

  if (fetching) {
    return (
      <FeedLoadingState
        title="Tuning your feed…"
        description="Searching YouTube for videos that match your taste profile."
      />
    );
  }

  return (
    <section className="space-y-8">
      <ForYouControlBar
        activeSorts={activeSorts}
        blockedCount={state.blockedTags.length}
        positiveCount={positiveCount}
        query={query}
        resultCount={picks.length}
        trainedCount={trainedCount}
        onRefresh={handleRefresh}
        fetching={fetching}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_410px]">
        {topPick ? (
          <HeroRecommendation
            onBlockTag={blockTag}
            onPreferTag={(tag) => addPreference("tag", tag)}
            onSignal={(signal) => signalVideo(topPick.video, signal)}
            pick={topPick}
          />
        ) : (
          <EmptyRecommendationsState onRefresh={handleRefresh} />
        )}
        <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
          <RecommendationSummary
            categories={favoriteCategories}
            tags={favoriteTags}
            trainedCount={trainedCount}
            positiveCount={positiveCount}
          />
          <PreferenceManager
            blockedTags={state.blockedTags}
            onAddPreference={addPreference}
            onBlockTag={blockTag}
            onRemovePreference={removePreference}
            onUnblockTag={unblockTag}
            profile={state.profile}
            videos={videos}
          />
        </div>
      </div>

      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-primary/90">
              Ranked batch
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-[-0.055em] text-white sm:text-4xl">
              Videos the engine predicts you will like
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            Pulled from YouTube using your taste profile — not from the videos you already swiped.
          </p>
        </div>

        <SortControls activeSorts={activeSorts} onToggle={toggleSort} />

        {picks.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {picks.map((pick, index) => (
              <RecommendationCard
                key={pick.video.id}
                onBlockTag={blockTag}
                onPreferTag={(tag) => addPreference("tag", tag)}
                onSignal={(signal) => signalVideo(pick.video, signal)}
                pick={pick}
                rank={index + 1}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-[1.5rem] border border-dashed border-white/10 bg-black/25 p-6 text-center text-sm text-muted-foreground">
            No unseen For You cards in this batch. Refresh or keep training to unlock a new set.
          </p>
        )}
      </div>
    </section>
  );
}

function ForYouControlBar({
  activeSorts,
  blockedCount,
  fetching,
  onRefresh,
  positiveCount,
  query,
  resultCount,
  trainedCount,
}: {
  activeSorts: SortMetric[];
  blockedCount: number;
  fetching: boolean;
  onRefresh: () => void;
  positiveCount: number;
  query: string;
  resultCount: number;
  trainedCount: number;
}) {
  const stats = [
    { label: "Signals", value: trainedCount },
    { label: "Positive", value: positiveCount },
    { label: "Results", value: resultCount },
    { label: "Blocked", value: blockedCount },
  ];

  return (
    <div className="grid gap-4 rounded-[2rem] border border-white/10 bg-black/30 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.28em] text-primary/90">
          For You command center
        </p>
        <h2 className="mt-2 text-3xl font-black tracking-[-0.055em] text-white sm:text-4xl">
          Your taste vector, turned into discovery.
        </h2>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-muted-foreground">
          <Badge className="border-primary/20 bg-primary/10 text-primary">Search: {query}</Badge>
          <Badge>{activeSorts.length === 0 ? "Default sort" : `${activeSorts.length} sort signal${activeSorts.length === 1 ? "" : "s"}`}</Badge>
        </div>
      </div>
      <div className="space-y-3 lg:min-w-[520px]">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-[1.25rem] border border-white/10 bg-white/[0.045] p-4">
              <p className="text-3xl font-black tracking-[-0.06em] text-white">{stat.value}</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
        <Button variant="outline" onClick={onRefresh} disabled={fetching} className="w-full">
          {fetching ? "Loading…" : "Refresh ranked feed"}
        </Button>
      </div>
    </div>
  );
}

function SortControls({
  activeSorts,
  onToggle,
}: {
  activeSorts: SortMetric[];
  onToggle: (metric: SortMetric) => void;
}) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.065),rgba(255,255,255,0.025))] p-4 shadow-2xl shadow-black/25 backdrop-blur-xl">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-xl font-black tracking-[-0.04em] text-white">Sort signals</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            Toggle one or combine a few. The feed re-ranks instantly.
          </p>
        </div>
        <p className="text-xs font-black uppercase tracking-[0.24em] text-muted-foreground">
          {activeSorts.length === 0 ? "Default ranking" : `${activeSorts.length} active`}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        {sortOptions.map((option) => {
          const isActive = activeSorts.includes(option.metric);

          return (
            <button
              key={option.metric}
              type="button"
              aria-pressed={isActive}
              onClick={() => onToggle(option.metric)}
              className={cn(
                "rounded-[1.25rem] border px-4 py-3 text-left transition duration-200",
                isActive
                  ? "border-primary/45 bg-primary/15 text-primary shadow-[0_0_34px_-22px_var(--primary)]"
                  : "border-white/10 bg-black/25 text-muted-foreground hover:border-primary/25 hover:bg-primary/10 hover:text-white",
              )}
            >
              <span className="block font-black tracking-[-0.02em]">{option.label}</span>
              <span className="text-xs opacity-75">{option.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function HeroRecommendation({
  onBlockTag,
  onPreferTag,
  onSignal,
  pick,
}: {
  onBlockTag: (tag: string) => void;
  onPreferTag: (tag: string) => void;
  onSignal: (signal: Signal) => void;
  pick: ScoredVideo;
}) {
  const { video } = pick;

  return (
    <Card className="overflow-hidden">
      <a
        href={video.youtubeUrl ?? `https://www.youtube.com/watch?v=${video.id}`}
        target="_blank"
        rel="noopener noreferrer"
        className="group block"
      >
        <div className={`relative min-h-[440px] overflow-hidden bg-gradient-to-br ${video.color} p-6 sm:min-h-[540px]`}>
          {video.thumbnailUrl ? (
            <img
              src={video.thumbnailUrl}
              alt={video.title}
              className="absolute inset-0 h-full w-full object-cover opacity-65 transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.28),transparent_26%),radial-gradient(circle_at_78%_18%,rgba(255,255,255,0.16),transparent_24%)]" />
          )}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.12),rgba(0,0,0,0.82))]" />
          <div className="relative z-10 flex h-full min-h-[392px] flex-col justify-between sm:min-h-[492px]">
            <div className="flex flex-wrap gap-2">
              <Badge className="border-white/15 bg-black/45 text-white">Top prediction</Badge>
              <Badge className="border-primary/35 bg-primary/25 text-white">
                {pick.confidence}% match
              </Badge>
              <Badge className="border-white/15 bg-black/45 text-white">{video.duration}</Badge>
            </div>
            <div className="max-w-3xl text-white">
              <p className="text-sm font-black uppercase tracking-[0.25em] text-white/70">
                {video.category} • {video.creator}
              </p>
              <h2 className="mt-3 text-4xl font-black tracking-[-0.06em] sm:text-6xl">
                {video.title}
              </h2>
              <p className="mt-4 max-w-2xl leading-7 text-white/75">{video.description}</p>
              <VideoMetrics video={video} tone="dark" />
            </div>
          </div>
        </div>
      </a>
      <CardContent className="space-y-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div>
            <h3 className="mb-3 text-lg font-black tracking-[-0.03em] text-white">
              Why this surfaced
            </h3>
            <ReasonList reasons={pick.reasons} />
          </div>
          <div className="rounded-[1.25rem] border border-white/10 bg-black/25 p-4">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-muted-foreground">
              Confidence
            </p>
            <div className="mt-3 flex items-center gap-3">
              <span className="text-4xl font-black tracking-[-0.06em] text-white">{pick.confidence}%</span>
              <Progress value={pick.confidence} className="flex-1" />
            </div>
          </div>
        </div>
        <EditableTagList onBlockTag={onBlockTag} onPreferTag={onPreferTag} tags={video.tags} />
        <ActionBar onSignal={onSignal} />
      </CardContent>
    </Card>
  );
}

function RecommendationSummary({
  categories,
  positiveCount,
  tags,
  trainedCount,
}: {
  categories: string[];
  positiveCount: number;
  tags: string[];
  trainedCount: number;
}) {
  const confidence = Math.min(100, Math.max(trainedCount, categories.length + tags.length) * 10);

  return (
    <Card>
      <CardHeader>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-primary/85">
          Algorithm state
        </p>
        <h2 className="text-2xl font-black tracking-[-0.04em]">Why these picks?</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Your current positive signals shape the search query and the final ranking.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Training swipes" value={trainedCount} />
          <Stat label="Positive signals" value={positiveCount} />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-bold text-white">Profile confidence</span>
            <span className="font-mono text-xs text-muted-foreground">{confidence}%</span>
          </div>
          <Progress value={confidence} />
        </div>
        <PreferenceLine title="Top categories" items={categories} />
        <PreferenceLine title="Favorite tags" items={tags} />
      </CardContent>
    </Card>
  );
}

function RecommendationCard({
  onBlockTag,
  onPreferTag,
  onSignal,
  pick,
  rank,
}: {
  onBlockTag: (tag: string) => void;
  onPreferTag: (tag: string) => void;
  onSignal: (signal: Signal) => void;
  pick: ScoredVideo;
  rank: number;
}) {
  const { video } = pick;

  return (
    <Card className="group overflow-hidden">
      <a
        href={video.youtubeUrl ?? `https://www.youtube.com/watch?v=${video.id}`}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
      >
        <div className={`relative aspect-video overflow-hidden bg-gradient-to-br ${video.color}`}>
          {video.thumbnailUrl ? (
            <img
              src={video.thumbnailUrl}
              alt={video.title}
              className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : null}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.05),rgba(0,0,0,0.74))]" />
          <div className="absolute left-4 top-4 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-sm font-black text-white backdrop-blur">
            #{rank}
          </div>
          <div className="absolute bottom-4 right-4 rounded-full border border-primary/35 bg-primary/25 px-3 py-1 text-sm font-black text-white backdrop-blur">
            {pick.confidence}%
          </div>
        </div>
      </a>
      <CardContent className="space-y-4 pt-5">
        <div>
          <Badge className="border-primary/20 bg-primary/10 text-primary">{video.category}</Badge>
          <h3 className="mt-3 line-clamp-2 text-xl font-black tracking-[-0.04em] text-white">
            {video.title}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">{video.creator}</p>
        </div>
        <VideoMetrics video={video} />
        <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">{video.description}</p>
        <ReasonList reasons={pick.reasons.slice(0, 2)} />
        <EditableTagList compact onBlockTag={onBlockTag} onPreferTag={onPreferTag} tags={video.tags} />
        <ActionBar onSignal={onSignal} />
      </CardContent>
    </Card>
  );
}

function EditableTagList({
  compact = false,
  onBlockTag,
  onPreferTag,
  tags,
}: {
  compact?: boolean;
  onBlockTag: (tag: string) => void;
  onPreferTag: (tag: string) => void;
  tags: string[];
}) {
  if (tags.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap gap-2", compact && "max-h-16 overflow-hidden")}>
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex overflow-hidden rounded-full border border-white/10 bg-white/[0.045] text-xs font-bold text-muted-foreground"
        >
          <button
            aria-label={`Add ${tag} to liked tags`}
            className="px-3 py-1.5 transition-colors hover:bg-primary/10 hover:text-primary"
            onClick={() => onPreferTag(tag)}
            type="button"
          >
            #{tag}
          </button>
          <button
            aria-label={`Hide videos tagged ${tag}`}
            className="border-l border-white/10 px-2.5 py-1.5 text-destructive transition-colors hover:bg-destructive/10"
            onClick={() => onBlockTag(tag)}
            type="button"
          >
            ×
          </button>
        </span>
      ))}
    </div>
  );
}

function VideoMetrics({ video, tone = "default" }: { video: Video; tone?: "default" | "dark" }) {
  const metricClass =
    tone === "dark"
      ? "border-white/15 bg-black/35 text-white backdrop-blur"
      : "border-white/10 bg-black/25 text-muted-foreground";

  return (
    <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-bold">
      <MetricPill className={metricClass} label="Views" value={video.views} />
      <MetricPill className={metricClass} label="Likes" value={video.likes ?? "–"} />
      <MetricPill className={metricClass} label="Subs" value={video.subscribers ?? "–"} />
    </div>
  );
}

function MetricPill({
  className,
  label,
  value,
}: {
  className: string;
  label: string;
  value: string;
}) {
  return (
    <div className={cn("rounded-2xl border px-3 py-2", className)}>
      <span className="block text-[10px] uppercase tracking-[0.18em] opacity-70">{label}</span>
      <span className="mt-1 block text-sm text-white">{value}</span>
    </div>
  );
}

function NeedsTrainingState({
  onReset,
  trainedCount,
}: {
  onReset: () => void;
  trainedCount: number;
}) {
  return (
    <div className="grid min-h-[540px] place-items-center rounded-[2rem] border border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.075),rgba(255,255,255,0.025))] p-8 text-center shadow-2xl shadow-black/30 backdrop-blur-xl">
      <div className="max-w-md">
        <p className="text-6xl">💘</p>
        <h2 className="mt-5 text-4xl font-black tracking-[-0.055em] text-white">Train with a few likes first</h2>
        <p className="mt-3 leading-7 text-muted-foreground">
          The engine needs at least one like or save before it can build a confident For You page. You have {trainedCount} swipe
          {trainedCount === 1 ? "" : "s"} logged.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/train"
            className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-black text-primary-foreground transition hover:brightness-110"
          >
            Start swiping
          </Link>
          <Button variant="outline" onClick={onReset}>
            Reset profile
          </Button>
        </div>
      </div>
    </div>
  );
}

function EmptyRecommendationsState({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div className="grid min-h-[440px] place-items-center rounded-[2rem] border border-dashed border-white/10 bg-black/25 p-8 text-center shadow-2xl shadow-black/30 backdrop-blur-xl">
      <div className="max-w-md">
        <p className="text-6xl">🧭</p>
        <h2 className="mt-5 text-4xl font-black tracking-[-0.055em] text-white">No fresh predictions in this batch</h2>
        <p className="mt-3 leading-7 text-muted-foreground">
          You have already trained on or hidden everything we found here. Refresh the feed or swipe a few more videos.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={onRefresh}>Refresh feed</Button>
          <Link
            href="/train"
            className="inline-flex h-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-5 text-sm font-bold text-white transition hover:bg-white/[0.08]"
          >
            Keep training
          </Link>
        </div>
      </div>
    </div>
  );
}

function FeedLoadingState({ title, description }: { title: string; description: string }) {
  return (
    <div className="grid min-h-[540px] place-items-center rounded-[2rem] border border-white/10 bg-black/30 p-8 text-center text-muted-foreground shadow-2xl shadow-black/30 backdrop-blur-xl">
      <div className="space-y-4">
        <div className="mx-auto size-12 animate-pulse rounded-full bg-primary shadow-[0_0_40px_var(--primary)]" />
        <div>
          <p className="text-xl font-black tracking-[-0.03em] text-white">{title}</p>
          <p className="mt-1 text-sm">{description}</p>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-black/25 p-4">
      <p className="text-3xl font-black tracking-[-0.06em] text-white">{value}</p>
      <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

function PreferenceLine({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="mb-3 font-black tracking-[-0.02em] text-white">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {items.length > 0 ? (
          items.map((item) => (
            <Badge key={item} className="border-primary/20 bg-primary/10 text-primary">
              {item}
            </Badge>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">Still learning.</p>
        )}
      </div>
    </div>
  );
}

function ReasonList({ reasons }: { reasons: string[] }) {
  return (
    <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
      {reasons.map((reason) => (
        <li key={reason} className="flex gap-2">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
          <span>{reason}</span>
        </li>
      ))}
    </ul>
  );
}

function sortRecommendations(items: ScoredVideo[], activeSorts: SortMetric[]) {
  const metrics = activeSorts.length > 0 ? activeSorts : (["match"] satisfies SortMetric[]);
  const maxValues: Record<SortMetric, number> = {
    match: 100,
    views: Math.max(1, ...items.map((item) => metricValue(item, "views"))),
    likes: Math.max(1, ...items.map((item) => metricValue(item, "likes"))),
    subscribers: Math.max(1, ...items.map((item) => metricValue(item, "subscribers"))),
  };

  return [...items].sort((a, b) => {
    const scoreA = combinedSortScore(a, metrics, maxValues);
    const scoreB = combinedSortScore(b, metrics, maxValues);

    return scoreB - scoreA || b.score - a.score || metricValue(b, "views") - metricValue(a, "views");
  });
}

function combinedSortScore(
  item: ScoredVideo,
  metrics: SortMetric[],
  maxValues: Record<SortMetric, number>,
) {
  return metrics.reduce((total, metric) => {
    const weight = metric === "match" ? 1.4 : 1;
    return total + (metricValue(item, metric) / maxValues[metric]) * weight;
  }, 0);
}

function metricValue(item: ScoredVideo, metric: SortMetric) {
  if (metric === "match") return item.confidence;
  if (metric === "views") return item.video.viewCount ?? parseCompactNumber(item.video.views);
  if (metric === "likes") return item.video.likeCount ?? parseCompactNumber(item.video.likes);
  return item.video.subscriberCount ?? parseCompactNumber(item.video.subscribers);
}

function parseCompactNumber(value?: string) {
  if (!value || value === "–") return 0;

  const normalizedValue = value.trim().toUpperCase();
  const amount = parseFloat(normalizedValue);
  if (Number.isNaN(amount)) return 0;

  if (normalizedValue.endsWith("B")) return amount * 1_000_000_000;
  if (normalizedValue.endsWith("M")) return amount * 1_000_000;
  if (normalizedValue.endsWith("K")) return amount * 1_000;
  return amount;
}

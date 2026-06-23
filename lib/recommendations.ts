import {
  learnPreferenceVector,
  scoreVideoWithFeatures,
  type RatedVideo,
} from "@/lib/features";
import type { Video } from "@/lib/videos";

export type { RatedVideo };
export type Signal = "like" | "dislike" | "skip" | "save";
export type PreferenceKind = "category" | "tag";

export type TasteProfile = {
  categories: Record<string, number>;
  tags: Record<string, number>;
  creators: Record<string, number>;
  signals: Record<Signal, number>;
};

export const emptyTasteProfile = (): TasteProfile => ({
  categories: {},
  tags: {},
  creators: {},
  signals: { like: 0, dislike: 0, skip: 0, save: 0 },
});

const weights: Record<Signal, number> = {
  like: 2,
  save: 3,
  skip: -0.5,
  dislike: -2,
};

const manualPreferenceWeights: Record<PreferenceKind, number> = {
  category: 3,
  tag: 2,
};

const blockedTagPenalty = -6;

export function updateProfile(
  profile: TasteProfile,
  video: Video,
  signal: Signal,
): TasteProfile {
  const weight = weights[signal];

  return {
    categories: addScore(
      profile.categories,
      normalizePreferenceValue("category", video.category),
      weight,
    ),
    tags: video.tags.reduce(
      (scores, tag) => addScore(scores, normalizePreferenceValue("tag", tag), weight / 2),
      profile.tags,
    ),
    creators: addScore(profile.creators, video.creator, weight / 2),
    signals: {
      ...profile.signals,
      [signal]: profile.signals[signal] + 1,
    },
  };
}

export function addManualPreference(
  profile: TasteProfile,
  kind: PreferenceKind,
  rawValue: string,
): TasteProfile {
  const value = normalizePreferenceValue(kind, rawValue);

  if (!value) {
    return profile;
  }

  if (kind === "category") {
    return {
      ...profile,
      categories: addManualScore(profile.categories, value, manualPreferenceWeights.category),
    };
  }

  return {
    ...profile,
    tags: addManualScore(profile.tags, value, manualPreferenceWeights.tag),
  };
}

export function removeManualPreference(
  profile: TasteProfile,
  kind: PreferenceKind,
  rawValue: string,
): TasteProfile {
  const value = normalizePreferenceValue(kind, rawValue);

  if (!value) {
    return profile;
  }

  if (kind === "category") {
    return { ...profile, categories: removeScore(profile.categories, value) };
  }

  return { ...profile, tags: removeScore(profile.tags, value) };
}

export function blockTagInProfile(profile: TasteProfile, rawTag: string): TasteProfile {
  const tag = normalizePreferenceValue("tag", rawTag);

  if (!tag) {
    return profile;
  }

  return {
    ...profile,
    tags: {
      ...removeScore(profile.tags, tag),
      [tag]: Math.min(scoreFor(profile.tags, tag), blockedTagPenalty),
    },
  };
}

export function unblockTagInProfile(profile: TasteProfile, rawTag: string): TasteProfile {
  return removeManualPreference(profile, "tag", rawTag);
}

export function scoreVideo(
  profile: TasteProfile,
  video: Video,
  blockedTags: string[] = [],
) {
  if (hasBlockedTag(video, blockedTags)) {
    return -999;
  }

  const categoryScore = scoreFor(
    profile.categories,
    normalizePreferenceValue("category", video.category),
  );
  const creatorScore = scoreFor(profile.creators, video.creator);
  const tagScore = video.tags.reduce(
    (total, tag) => total + scoreFor(profile.tags, normalizePreferenceValue("tag", tag)),
    0,
  );

  return categoryScore * 2 + creatorScore + tagScore;
}

export type ScoredVideo = {
  video: Video;
  score: number;
  confidence: number;
  reasons: string[];
};

export function rankVideos(
  profile: TasteProfile,
  videos: Video[],
  blockedTags: string[] = [],
  ratedVideos: RatedVideo[] = [],
): ScoredVideo[] {
  const prefVector = learnPreferenceVector(ratedVideos);
  const positiveCount = ratedVideos.filter(
    (r) => r.signal === "like" || r.signal === "save",
  ).length;
  // Feature weight ramps from 0 (at 3 positives) to 1.5 (at 18+ positives)
  const featureWeight = prefVector ? Math.min(Math.max((positiveCount - 3) / 15, 0), 1.5) : 0;

  return filterBlockedVideos(videos, blockedTags)
    .map((video) => {
      const baseScore = scoreVideo(profile, video);
      const featureScore = prefVector ? scoreVideoWithFeatures(prefVector, video) : 0;

      return {
        video,
        score: baseScore + featureScore * featureWeight,
        confidence: recommendationConfidence(baseScore, featureScore, featureWeight),
        reasons: recommendationReasons(profile, video, featureScore, featureWeight),
      };
    })
    .sort((a, b) => b.score - a.score || b.confidence - a.confidence);
}

export function positiveSignalCount(profile: TasteProfile) {
  return profile.signals.like + profile.signals.save;
}

export function totalSignalCount(profile: TasteProfile) {
  return Object.values(profile.signals).reduce((total, value) => total + value, 0);
}

export function hasBlockedTag(video: Video, blockedTags: string[]) {
  if (blockedTags.length === 0) {
    return false;
  }

  const blockedTagSet = normalizedTagSet(blockedTags);
  return video.tags.some((tag) => blockedTagSet.has(normalizePreferenceValue("tag", tag)));
}

export function filterBlockedVideos(videos: Video[], blockedTags: string[]) {
  if (blockedTags.length === 0) {
    return videos;
  }

  const blockedTagSet = normalizedTagSet(blockedTags);
  return videos.filter(
    (video) => !video.tags.some((tag) => blockedTagSet.has(normalizePreferenceValue("tag", tag))),
  );
}

export function normalizePreferenceValue(kind: PreferenceKind, value: string) {
  const cleanedValue = value.replace(/^#+/, "").trim().replace(/\s+/g, " ");

  if (!cleanedValue) {
    return "";
  }

  if (kind === "tag") {
    return cleanedValue.toLowerCase();
  }

  return cleanedValue
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function recommendationConfidence(
  score: number,
  featureScore: number = 0,
  featureWeight: number = 0,
) {
  if (featureWeight === 0) {
    return Math.max(18, Math.min(98, Math.round(45 + score * 8)));
  }
  // Once the feature model has enough data, switch to sigmoid-based like probability
  const combined = score / 3 + (featureScore * featureWeight) / 2;
  return Math.max(10, Math.min(97, Math.round(sigmoid(combined) * 100)));
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function recommendationReasons(
  profile: TasteProfile,
  video: Video,
  featureScore: number = 0,
  featureWeight: number = 0,
) {
  const reasons: string[] = [];
  const categoryScore = scoreFor(
    profile.categories,
    normalizePreferenceValue("category", video.category),
  );
  const creatorScore = scoreFor(profile.creators, video.creator);
  const matchingTags = Array.from(
    new Set(video.tags.map((tag) => normalizePreferenceValue("tag", tag))),
  )
    .filter((tag) => scoreFor(profile.tags, tag) > 0)
    .sort((a, b) => scoreFor(profile.tags, b) - scoreFor(profile.tags, a))
    .slice(0, 2);

  if (categoryScore > 0) {
    reasons.push(`Strong ${video.category} signal`);
  }

  if (matchingTags.length > 0) {
    reasons.push(`Matches ${matchingTags.map((tag) => `#${tag}`).join(" + ")}`);
  }

  if (creatorScore > 0) {
    reasons.push(`Creator style matches your profile`);
  }

  if (featureWeight > 0 && featureScore > 0.5) {
    reasons.push("Video format and engagement match your watch history");
  }

  if (reasons.length === 0) {
    reasons.push("Exploratory pick while the profile keeps learning");
  }

  return reasons;
}

// Builds a YouTube search query string from the user's taste profile.
export function profileToSearchQuery(
  profile: TasteProfile,
  blockedTags: string[] = [],
): string {
  const blockedTagSet = normalizedTagSet(blockedTags);
  const categories = favoriteEntries(profile.categories, 2);
  const tags = favoriteEntries(profile.tags, 10)
    .filter((tag) => !blockedTagSet.has(normalizePreferenceValue("tag", tag)))
    .slice(0, 5);

  return [...categories, ...tags].join(" ");
}

export function favoriteEntries(scores: Record<string, number>, limit = 3) {
  return Object.entries(scores)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name]) => name);
}

function positivePreferenceCount(profile: TasteProfile) {
  return [profile.categories, profile.tags, profile.creators].reduce(
    (total, scores) => total + Object.values(scores).filter((score) => score > 0).length,
    0,
  );
}

function addScore(scores: Record<string, number>, key: string, amount: number) {
  return {
    ...removeScore(scores, key),
    [key]: Number((scoreFor(scores, key) + amount).toFixed(2)),
  };
}

function addManualScore(scores: Record<string, number>, key: string, amount: number) {
  const boostedScore = Math.max(scoreFor(scores, key) + amount, amount);

  return {
    ...removeScore(scores, key),
    [key]: Number(boostedScore.toFixed(2)),
  };
}

function removeScore(scores: Record<string, number>, key: string) {
  const nextScores = { ...scores };
  const lowerKey = key.toLowerCase();

  for (const scoreKey of Object.keys(nextScores)) {
    if (scoreKey.toLowerCase() === lowerKey) {
      delete nextScores[scoreKey];
    }
  }

  return nextScores;
}

function scoreFor(scores: Record<string, number>, key: string) {
  if (scores[key] !== undefined) {
    return scores[key];
  }

  const lowerKey = key.toLowerCase();
  const matchingEntry = Object.entries(scores).find(
    ([scoreKey]) => scoreKey.toLowerCase() === lowerKey,
  );

  return matchingEntry?.[1] ?? 0;
}

function normalizedTagSet(tags: string[]) {
  return new Set(
    tags
      .map((tag) => normalizePreferenceValue("tag", tag))
      .filter((tag) => tag.length > 0),
  );
}

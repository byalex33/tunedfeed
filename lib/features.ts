import type { Video } from "@/lib/videos";

export type RatedVideo = {
  video: Video;
  signal: "like" | "dislike" | "skip" | "save";
};

const FEATURE_DIM = 10;

// Extracts a normalized numeric feature vector from a video.
// Mirrors the feature extraction approach from the rosadiaz video-finder-algorithm but
// adapted to TunedFeed's Video type and generalized beyond coding-only content.
export function extractVideoFeatureVector(video: Video): number[] {
  const title = video.title.toLowerCase();
  const desc = video.description.toLowerCase();
  const viewCount = video.viewCount ?? 0;
  const likeCount = video.likeCount ?? 0;

  return [
    // Engagement quality: like/view ratio, capped at 20% (unusually high engagement)
    Math.min(likeCount / Math.max(viewCount, 1), 0.2) / 0.2,
    // Video length: normalized to 1 hour max
    Math.min(parseDurationSeconds(video.duration) / 3600, 1),
    // Short-form format flag
    video.isShort ? 1 : 0,
    // Title length as a proxy for content type (click-bait vs. descriptive)
    Math.min(video.title.length / 150, 1),
    // Description length — channels that write longer descriptions tend to be more educational
    Math.min(video.description.length / 1000, 1),
    // Title sentiment: net positive/negative word count, normalized to [-1, 1]
    clamp(titleSentiment(title), -3, 3) / 3,
    // Content-type signals (keyword presence as binary features)
    containsAny(title, desc, ["tutorial", "learn", "course", "guide", "how to", "explained"]) ? 1 : 0,
    containsAny(title, desc, ["beginner", "start", "basics", "introduction", "getting started"]) ? 1 : 0,
    containsAny(title, desc, ["challenge", "build", "create", "project", "experiment"]) ? 1 : 0,
    containsAny(title, desc, ["vlog", "day in", "storytime", "reaction", "unboxing", "review"]) ? 1 : 0,
  ];
}

// Learns a preference direction vector by computing the mean feature vector of
// liked/saved videos minus the mean feature vector of disliked videos.
// Returns null when there aren't enough positive examples to be reliable (< 3).
export function learnPreferenceVector(ratedVideos: RatedVideo[]): number[] | null {
  const positives = ratedVideos
    .filter((r) => r.signal === "like" || r.signal === "save")
    .map((r) => extractVideoFeatureVector(r.video));

  if (positives.length < 3) return null;

  const negatives = ratedVideos
    .filter((r) => r.signal === "dislike")
    .map((r) => extractVideoFeatureVector(r.video));

  const posMean = meanVector(positives);
  // When no explicit dislikes yet, use a neutral 0.5 baseline so the preference
  // vector points purely toward liked-video characteristics.
  const negMean = negatives.length > 0 ? meanVector(negatives) : Array(FEATURE_DIM).fill(0.5);

  return posMean.map((v, i) => v - negMean[i]);
}

// Dot product of a video's feature vector against the learned preference direction.
// Positive values indicate the video shares characteristics with liked content.
export function scoreVideoWithFeatures(prefVector: number[], video: Video): number {
  const features = extractVideoFeatureVector(video);
  return features.reduce((sum, f, i) => sum + f * (prefVector[i] ?? 0), 0);
}

function parseDurationSeconds(duration: string): number {
  const parts = duration.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function titleSentiment(title: string): number {
  const positive = ["amazing", "best", "awesome", "great", "perfect", "love", "incredible", "brilliant", "must", "beautiful"];
  const negative = ["hard", "difficult", "impossible", "failed", "broke", "wrong", "worst", "avoid", "danger"];
  return (
    positive.filter((w) => title.includes(w)).length -
    negative.filter((w) => title.includes(w)).length
  );
}

function containsAny(title: string, desc: string, keywords: string[]): boolean {
  return keywords.some((kw) => title.includes(kw) || desc.includes(kw));
}

function meanVector(vectors: number[][]): number[] {
  if (vectors.length === 0) return Array(FEATURE_DIM).fill(0);
  const sum = vectors.reduce(
    (acc, v) => acc.map((x, i) => x + (v[i] ?? 0)),
    Array(FEATURE_DIM).fill(0),
  );
  return sum.map((x) => x / vectors.length);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

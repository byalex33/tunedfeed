import type { Video } from "@/lib/videos";

const API_KEY = process.env.YOUTUBE_API_KEY;
const BASE = "https://www.googleapis.com/youtube/v3";

const CATEGORY_MAP: Record<string, string> = {
  "1": "Film & Animation",
  "2": "Autos & Vehicles",
  "10": "Music",
  "15": "Pets & Animals",
  "17": "Sports",
  "19": "Travel",
  "20": "Gaming",
  "22": "People & Blogs",
  "23": "Comedy",
  "24": "Entertainment",
  "25": "News & Politics",
  "26": "Lifestyle",
  "27": "Education",
  "28": "Technology",
  "29": "Nonprofits & Activism",
};

const CATEGORY_COLORS: Record<string, string> = {
  "Film & Animation": "from-purple-950 via-violet-800 to-indigo-400",
  "Autos & Vehicles": "from-zinc-950 via-slate-700 to-blue-400",
  Music: "from-pink-900 via-rose-700 to-orange-400",
  "Pets & Animals": "from-amber-950 via-yellow-700 to-lime-400",
  Sports: "from-green-950 via-emerald-700 to-lime-400",
  Travel: "from-sky-950 via-blue-800 to-cyan-400",
  Gaming: "from-purple-950 via-fuchsia-800 to-yellow-300",
  "People & Blogs": "from-amber-900 via-orange-700 to-yellow-400",
  Comedy: "from-yellow-900 via-orange-600 to-red-400",
  Entertainment: "from-rose-900 via-pink-700 to-fuchsia-400",
  "News & Politics": "from-slate-950 via-zinc-800 to-gray-500",
  Lifestyle: "from-emerald-900 via-teal-700 to-lime-300",
  Education: "from-blue-950 via-indigo-800 to-sky-400",
  Technology: "from-violet-950 via-purple-800 to-cyan-500",
  "Nonprofits & Activism": "from-teal-950 via-green-800 to-emerald-400",
};

const DEFAULT_COLOR = "from-zinc-950 via-slate-800 to-indigo-400";

// YouTube category IDs to fetch for diverse training content
const TRAINING_CATEGORIES: Array<{ id: string; count: number }> = [
  { id: "20", count: 5 }, // Gaming
  { id: "28", count: 5 }, // Technology
  { id: "27", count: 5 }, // Education
  { id: "24", count: 5 }, // Entertainment
  { id: "22", count: 5 }, // People & Blogs
  { id: "17", count: 5 }, // Sports
  { id: "10", count: 5 }, // Music
  { id: "23", count: 5 }, // Comedy
];

const BROAD_TRAINING_QUERIES = [
  "science technology explained",
  "creative documentary",
  "travel food culture",
  "gaming analysis",
  "fitness health education",
  "music comedy entertainment",
  "sports highlights analysis",
  "design productivity tutorial",
];

const TRAINING_QUERY_SUFFIXES = [
  "explained",
  "documentary",
  "analysis",
  "tutorial",
  "deep dive",
  "best moments",
];

type YTSnippet = {
  title: string;
  channelTitle: string;
  channelId?: string;
  description: string;
  publishedAt: string;
  categoryId?: string;
  tags?: string[];
  thumbnails: {
    high?: { url: string };
    medium?: { url: string };
    default?: { url: string };
  };
};

type YTItem = {
  id: string | { videoId: string };
  snippet: YTSnippet;
  contentDetails?: { duration: string };
  statistics?: { viewCount?: string; likeCount?: string };
};

type YTChannelItem = {
  id: string;
  statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean };
};

type YTOEmbedResponse = {
  title: string;
  author_name: string;
  thumbnail_url?: string;
};

type SearchOrder = "date" | "rating" | "relevance" | "title" | "videoCount" | "viewCount";

export type TrainingVideoBatch = {
  baseQuery: string;
  videos: Video[];
  nextPageToken?: string;
  query: string;
};

export type TrainingVideoBatchOptions = {
  excludeIds?: string[];
  maxResults?: number;
  page?: number;
  pageToken?: string;
  query?: string;
  searchQuery?: string;
};

function parseDuration(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "0:00";
  const h = parseInt(match[1] ?? "0");
  const m = parseInt(match[2] ?? "0");
  const s = parseInt(match[3] ?? "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function detectShort(iso: string): boolean {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return false;
  const h = parseInt(match[1] ?? "0");
  const m = parseInt(match[2] ?? "0");
  const s = parseInt(match[3] ?? "0");
  return h * 3600 + m * 60 + s <= 60;
}

function formatCompactCount(count?: string): string {
  if (!count) return "–";

  const n = parseInt(count);
  if (Number.isNaN(n)) return "–";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return count;
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  if (months > 0) return `${months} month${months > 1 ? "s" : ""} ago`;
  if (weeks > 0) return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
  if (days > 0) return `${days} day${days > 1 ? "s" : ""} ago`;
  if (hours > 0) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  return "Today";
}

function mapItem(
  item: YTItem,
  fallbackCategory?: string,
  channelSubscribers: Record<string, string> = {},
): Video {
  const videoId = typeof item.id === "string" ? item.id : item.id.videoId;
  const { snippet, contentDetails, statistics } = item;
  const category =
    CATEGORY_MAP[snippet.categoryId ?? ""] ?? fallbackCategory ?? "Entertainment";
  const subscriberCount = snippet.channelId ? channelSubscribers[snippet.channelId] : undefined;

  return {
    id: videoId,
    title: snippet.title,
    creator: snippet.channelTitle,
    category,
    duration: contentDetails ? parseDuration(contentDetails.duration) : "–",
    views: formatCompactCount(statistics?.viewCount),
    likes: formatCompactCount(statistics?.likeCount),
    subscribers: formatCompactCount(subscriberCount),
    viewCount: statistics?.viewCount ? parseInt(statistics.viewCount) : undefined,
    likeCount: statistics?.likeCount ? parseInt(statistics.likeCount) : undefined,
    subscriberCount: subscriberCount ? parseInt(subscriberCount) : undefined,
    publishedAt: relativeTime(snippet.publishedAt),
    description: snippet.description.slice(0, 220).replace(/\n+/g, " "),
    tags: snippet.tags?.slice(0, 6) ?? [],
    color: CATEGORY_COLORS[category] ?? DEFAULT_COLOR,
    thumbnailUrl: snippet.thumbnails.high?.url ?? snippet.thumbnails.medium?.url,
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    isShort: contentDetails ? detectShort(contentDetails.duration) : false,
  };
}

async function ytFetch(path: string, params: Record<string, string>): Promise<Response> {
  if (!API_KEY) throw new Error("YOUTUBE_API_KEY is not set");
  const url = new URL(`${BASE}${path}`);
  url.searchParams.set("key", API_KEY);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return fetch(url.toString(), { next: { revalidate: 900 } });
}

async function fetchChannelSubscribers(items: YTItem[]): Promise<Record<string, string>> {
  const channelIds = Array.from(
    new Set(items.map((item) => item.snippet.channelId).filter((id): id is string => Boolean(id))),
  );

  if (channelIds.length === 0) {
    return {};
  }

  try {
    const res = await ytFetch("/channels", {
      part: "statistics",
      id: channelIds.slice(0, 50).join(","),
    });

    if (!res.ok) {
      return {};
    }

    const data = await res.json();
    return (data.items ?? []).reduce(
      (subscribers: Record<string, string>, item: YTChannelItem) => {
        if (!item.statistics?.hiddenSubscriberCount && item.statistics?.subscriberCount) {
          subscribers[item.id] = item.statistics.subscriberCount;
        }

        return subscribers;
      },
      {},
    );
  } catch {
    return {};
  }
}

async function mapItems(items: YTItem[], fallbackCategory?: string): Promise<Video[]> {
  const channelSubscribers = await fetchChannelSubscribers(items);
  return items.map((item) => mapItem(item, fallbackCategory, channelSubscribers));
}

export async function fetchVideoById(videoId: string): Promise<Video | null> {
  const id = videoId.trim();
  if (!id) return null;

  if (API_KEY) {
    try {
      const res = await ytFetch("/videos", {
        part: "snippet,contentDetails,statistics",
        id,
      });

      if (res.ok) {
        const data = await res.json();
        const [video] = await mapItems(data.items ?? []);
        if (video) return video;
      }
    } catch {
      // Fall through to the public oEmbed fallback below.
    }
  }

  return fetchOEmbedVideo(id);
}

async function fetchOEmbedVideo(videoId: string): Promise<Video | null> {
  try {
    const url = new URL("https://www.youtube.com/oembed");
    url.searchParams.set("url", `https://www.youtube.com/watch?v=${videoId}`);
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), { next: { revalidate: 86_400 } });
    if (!res.ok) return null;

    const data = (await res.json()) as YTOEmbedResponse;
    const category = inferCategoryFromTitle(data.title);

    return {
      id: videoId,
      title: data.title,
      creator: data.author_name,
      category,
      duration: "–",
      views: "–",
      publishedAt: "Imported",
      description: `Imported from YouTube so your taste profile can learn from videos you already like.`,
      tags: tagsFromTitle(data.title),
      color: CATEGORY_COLORS[category] ?? DEFAULT_COLOR,
      thumbnailUrl: data.thumbnail_url,
      youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  } catch {
    return null;
  }
}

function inferCategoryFromTitle(title: string) {
  const text = title.toLowerCase();
  const matches: Array<[string, string[]]> = [
    ["Technology", ["ai", "code", "coding", "programming", "software", "tech"]],
    ["Gaming", ["game", "gaming", "minecraft", "nintendo", "playstation", "xbox"]],
    ["Music", ["music", "song", "album", "concert", "guitar", "piano"]],
    ["Sports", ["nba", "nfl", "soccer", "football", "workout", "fitness", "sport"]],
    ["Travel", ["travel", "tour", "city", "country", "flight", "hotel"]],
    ["Education", ["explained", "learn", "lesson", "tutorial", "science", "history"]],
    ["Lifestyle", ["home", "desk", "routine", "food", "cooking", "makeover"]],
    ["Comedy", ["funny", "comedy", "joke", "sketch"]],
  ];

  return matches.find(([, words]) => words.some((word) => text.includes(word)))?.[0] ?? "Entertainment";
}

function tagsFromTitle(title: string) {
  const stopWords = new Set([
    "about",
    "after",
    "before",
    "from",
    "that",
    "the",
    "this",
    "with",
    "your",
  ]);

  return Array.from(
    new Set(
      title
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((word) => word.length > 2 && !stopWords.has(word)),
    ),
  ).slice(0, 6);
}

function uniqueVideos(videos: Video[], excludeIds: Iterable<string> = []): Video[] {
  const seen = new Set(excludeIds);
  const unique: Video[] = [];

  for (const video of videos) {
    if (seen.has(video.id)) continue;
    seen.add(video.id);
    unique.push(video);
  }

  return unique;
}

function shuffleVideos(videos: Video[]): Video[] {
  const shuffled = [...videos];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

function trainingSearchQuery(query: string | undefined, page: number): string {
  const trimmedQuery = query?.trim();

  if (!trimmedQuery) {
    return BROAD_TRAINING_QUERIES[page % BROAD_TRAINING_QUERIES.length];
  }

  const suffix = TRAINING_QUERY_SUFFIXES[page % TRAINING_QUERY_SUFFIXES.length];
  return `${trimmedQuery} ${suffix}`;
}

async function fetchPopularByCategory(categoryId: string, maxResults: number): Promise<Video[]> {
  try {
    const res = await ytFetch("/videos", {
      part: "snippet,contentDetails,statistics",
      chart: "mostPopular",
      regionCode: "US",
      videoCategoryId: categoryId,
      maxResults: String(maxResults),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const fallbackCategory = CATEGORY_MAP[categoryId];
    return mapItems(data.items ?? [], fallbackCategory);
  } catch {
    return [];
  }
}

// Fetches a diverse set of popular YouTube videos for the swipe training queue.
export async function fetchTrainingVideos(): Promise<Video[]> {
  const batches = await Promise.allSettled(
    TRAINING_CATEGORIES.map(({ id, count }) => fetchPopularByCategory(id, count)),
  );

  const videos: Video[] = [];
  for (const result of batches) {
    if (result.status === "fulfilled") videos.push(...result.value);
  }

  return shuffleVideos(videos);
}

type SearchVideosPageOptions = {
  excludeIds?: string[];
  order?: SearchOrder;
  pageToken?: string;
};

async function searchVideosPage(
  query: string,
  maxResults = 16,
  options: SearchVideosPageOptions = {},
): Promise<{ videos: Video[]; nextPageToken?: string }> {
  try {
    const params: Record<string, string> = {
      part: "snippet",
      type: "video",
      q: query,
      maxResults: String(Math.min(Math.max(maxResults, 1), 50)),
      videoDuration: "medium",
      relevanceLanguage: "en",
      safeSearch: "moderate",
      order: options.order ?? "relevance",
    };

    if (options.pageToken) {
      params.pageToken = options.pageToken;
    }

    // search.list returns IDs; a second videos.list call gets full details.
    const searchRes = await ytFetch("/search", params);
    if (!searchRes.ok) return { videos: [] };
    const searchData = await searchRes.json();

    const ids: string[] = (searchData.items ?? [])
      .map((item: { id: { videoId?: string } }) => item.id.videoId)
      .filter((id: string | undefined): id is string => Boolean(id));
    if (ids.length === 0) {
      return { videos: [], nextPageToken: searchData.nextPageToken };
    }

    const detailRes = await ytFetch("/videos", {
      part: "snippet,contentDetails,statistics",
      id: ids.join(","),
    });
    if (!detailRes.ok) return { videos: [], nextPageToken: searchData.nextPageToken };
    const detailData = await detailRes.json();

    const videos = await mapItems(detailData.items ?? []);

    return {
      videos: uniqueVideos(videos, options.excludeIds),
      nextPageToken: searchData.nextPageToken,
    };
  } catch {
    return { videos: [] };
  }
}

// Searches YouTube for videos matching a free-text query, used for recommendations.
export async function searchVideos(query: string, maxResults = 16): Promise<Video[]> {
  const { videos } = await searchVideosPage(query, maxResults);
  return videos;
}

// Like searchVideos but returns the nextPageToken so callers can paginate for variety.
export async function searchVideosWithPagination(
  query: string,
  maxResults = 25,
  pageToken?: string,
): Promise<{ videos: Video[]; nextPageToken?: string }> {
  return searchVideosPage(query, maxResults, { pageToken });
}

export async function fetchTrainingVideoBatch(
  options: TrainingVideoBatchOptions = {},
): Promise<TrainingVideoBatch> {
  const maxResults = options.maxResults ?? 20;
  const page = options.page ?? 0;
  const baseQuery = options.query?.trim() ?? "";
  const query = options.pageToken && options.searchQuery
    ? options.searchQuery
    : trainingSearchQuery(baseQuery, page);
  const searchResult = await searchVideosPage(query, Math.min(maxResults, 50), {
    excludeIds: options.excludeIds,
    order: options.query?.trim() ? "relevance" : "viewCount",
    pageToken: options.pageToken,
  });

  let videos = searchResult.videos;

  // If the current search page was thin after duplicate filtering, supplement with
  // cheap popular-category calls so the trainer does not stall.
  if (videos.length < Math.min(8, maxResults) && !options.pageToken) {
    const categoryOffset = page % TRAINING_CATEGORIES.length;
    const rotatedCategories = [
      ...TRAINING_CATEGORIES.slice(categoryOffset),
      ...TRAINING_CATEGORIES.slice(0, categoryOffset),
    ];
    const popularBatches = await Promise.allSettled(
      rotatedCategories.slice(0, 3).map(({ id }) => fetchPopularByCategory(id, 10)),
    );

    const popularVideos = popularBatches.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    );
    videos = uniqueVideos([...videos, ...popularVideos], options.excludeIds);
  }

  return {
    baseQuery,
    videos: shuffleVideos(videos).slice(0, maxResults),
    nextPageToken: searchResult.nextPageToken,
    query,
  };
}

export function isYouTubeConfigured(): boolean {
  return Boolean(API_KEY);
}

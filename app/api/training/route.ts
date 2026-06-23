import { profileToSearchQuery, type TasteProfile } from "@/lib/recommendations";
import {
  fetchTrainingVideoBatch,
  fetchTrainingVideos,
  isYouTubeConfigured,
} from "@/lib/youtube";
import { trainingVideos } from "@/lib/videos";

type TrainingRequest = {
  excludeIds?: string[];
  maxResults?: number;
  page?: number;
  pageToken?: string;
  profile?: TasteProfile;
  query?: string;
  searchQuery?: string;
};

export async function GET() {
  if (!isYouTubeConfigured()) {
    return Response.json(trainingVideos);
  }

  const videos = await fetchTrainingVideos();

  // Fall back to mock data if the API call returned nothing (e.g., quota exceeded)
  return Response.json(videos.length > 0 ? videos : trainingVideos);
}

export async function POST(request: Request) {
  const body = await readTrainingRequest(request);
  const excludeIds = Array.isArray(body.excludeIds) ? body.excludeIds : [];
  const query = body.query?.trim() || (body.profile ? profileToSearchQuery(body.profile) : "");
  const maxResults = body.maxResults ?? 24;

  if (!isYouTubeConfigured()) {
    return Response.json({
      videos: trainingVideos.filter((video) => !excludeIds.includes(video.id)).slice(0, maxResults),
      baseQuery: query,
      query,
    });
  }

  const batch = await fetchTrainingVideoBatch({
    excludeIds,
    maxResults,
    page: body.page,
    pageToken: body.pageToken,
    query,
    searchQuery: body.searchQuery,
  });

  if (batch.videos.length > 0) {
    return Response.json(batch);
  }

  return Response.json({
    ...batch,
    videos: trainingVideos.filter((video) => !excludeIds.includes(video.id)).slice(0, maxResults),
  });
}

async function readTrainingRequest(request: Request): Promise<TrainingRequest> {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

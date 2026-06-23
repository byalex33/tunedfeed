import type { NextRequest } from "next/server";
import { searchVideosWithPagination, isYouTubeConfigured } from "@/lib/youtube";
import { discoveryVideos } from "@/lib/videos";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const pageToken = request.nextUrl.searchParams.get("pageToken") ?? undefined;

  if (!isYouTubeConfigured() || !q.trim()) {
    return Response.json({ videos: discoveryVideos });
  }

  const { videos, nextPageToken } = await searchVideosWithPagination(q, 25, pageToken);

  return Response.json({
    videos: videos.length > 0 ? videos : discoveryVideos,
    nextPageToken,
  });
}

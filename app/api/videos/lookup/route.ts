import { fetchVideoById } from "@/lib/youtube";

type VideoLookupRequest = {
  url?: unknown;
};

export async function POST(request: Request) {
  const body = await readLookupRequest(request);
  const url = typeof body.url === "string" ? body.url : "";
  const videoId = extractYouTubeVideoId(url);

  if (!videoId) {
    return Response.json(
      { error: "Paste a valid YouTube video, Shorts, or youtu.be link." },
      { status: 400 },
    );
  }

  const video = await fetchVideoById(videoId);

  if (!video) {
    return Response.json(
      { error: "Could not load that video. Check that it is public and try again." },
      { status: 404 },
    );
  }

  return Response.json({ video });
}

async function readLookupRequest(request: Request): Promise<VideoLookupRequest> {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function extractYouTubeVideoId(input: string) {
  const trimmedInput = input.trim();

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmedInput)) {
    return trimmedInput;
  }

  try {
    const url = new URL(trimmedInput);
    const hostname = url.hostname.replace(/^www\./, "").toLowerCase();

    if (hostname === "youtu.be") {
      return normalizeVideoId(url.pathname.split("/").filter(Boolean)[0]);
    }

    if (hostname === "youtube.com" || hostname === "m.youtube.com" || hostname === "music.youtube.com") {
      const watchId = normalizeVideoId(url.searchParams.get("v"));
      if (watchId) return watchId;

      const [kind, id] = url.pathname.split("/").filter(Boolean);
      if (["embed", "shorts", "live"].includes(kind)) {
        return normalizeVideoId(id);
      }
    }
  } catch {
    const match = trimmedInput.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([a-zA-Z0-9_-]{11})/);
    return normalizeVideoId(match?.[1]);
  }

  return null;
}

function normalizeVideoId(value: string | null | undefined) {
  return value && /^[a-zA-Z0-9_-]{11}$/.test(value) ? value : null;
}

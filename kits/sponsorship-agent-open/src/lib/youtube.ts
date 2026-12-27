const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

function getApiKey() {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error("YOUTUBE_API_KEY is not set");
  return key;
}

interface YouTubeChannelSnippet {
  title: string;
  description: string;
  customUrl?: string;
  thumbnails?: { high?: { url: string } };
}

interface YouTubeChannelStatistics {
  subscriberCount: string;
  videoCount: string;
  viewCount: string;
}

interface YouTubeChannelItem {
  id: string;
  snippet: YouTubeChannelSnippet;
  statistics: YouTubeChannelStatistics;
}

interface YouTubeVideoSnippet {
  title: string;
  description: string;
  publishedAt: string;
  thumbnails?: { high?: { url: string } };
}

interface YouTubeVideoStatistics {
  viewCount?: string;
  likeCount?: string;
  commentCount?: string;
}

interface YouTubeVideoContentDetails {
  duration: string; // ISO 8601 duration, e.g. "PT15M33S"
}

interface YouTubeVideoItem {
  id: string;
  snippet: YouTubeVideoSnippet;
  statistics: YouTubeVideoStatistics;
  contentDetails: YouTubeVideoContentDetails;
}

/**
 * Parse a YouTube channel URL/handle into a searchable identifier.
 * Supports:
 *   - https://youtube.com/@handle
 *   - https://youtube.com/channel/UC...
 *   - https://youtube.com/c/CustomName
 *   - @handle
 *   - UC... (raw channel ID)
 */
export function parseChannelInput(input: string): {
  type: "id" | "handle" | "custom" | "search";
  value: string;
} {
  const trimmed = input.trim();

  // Direct channel ID
  if (trimmed.startsWith("UC") && trimmed.length === 24) {
    return { type: "id", value: trimmed };
  }

  // @handle (with or without URL)
  const handleMatch = trimmed.match(
    /(?:youtube\.com\/)?@([a-zA-Z0-9_.-]+)/
  );
  if (handleMatch) {
    return { type: "handle", value: `@${handleMatch[1]}` };
  }

  // Channel ID URL
  const channelIdMatch = trimmed.match(
    /youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})/
  );
  if (channelIdMatch) {
    return { type: "id", value: channelIdMatch[1] };
  }

  // Custom URL (/c/name)
  const customMatch = trimmed.match(/youtube\.com\/c\/([a-zA-Z0-9_.-]+)/);
  if (customMatch) {
    return { type: "custom", value: customMatch[1] };
  }

  // Bare @handle
  if (trimmed.startsWith("@")) {
    return { type: "handle", value: trimmed };
  }

  // Fallback: search by name
  return { type: "search", value: trimmed };
}

/**
 * Resolve a channel input to a YouTube channel ID and data.
 */
export async function resolveChannel(
  input: string
): Promise<YouTubeChannelItem | null> {
  const parsed = parseChannelInput(input);
  const apiKey = getApiKey();

  if (parsed.type === "id") {
    const url = `${YOUTUBE_API_BASE}/channels?part=snippet,statistics&id=${parsed.value}&key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    return data.items?.[0] ?? null;
  }

  if (parsed.type === "handle") {
    const url = `${YOUTUBE_API_BASE}/channels?part=snippet,statistics&forHandle=${parsed.value.replace("@", "")}&key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    return data.items?.[0] ?? null;
  }

  // For custom URLs and search, use the search endpoint
  const searchUrl = `${YOUTUBE_API_BASE}/search?part=snippet&type=channel&q=${encodeURIComponent(parsed.value)}&maxResults=1&key=${apiKey}`;
  const searchRes = await fetch(searchUrl);
  const searchData = await searchRes.json();
  const channelId = searchData.items?.[0]?.snippet?.channelId;

  if (!channelId) return null;

  // Fetch full channel data
  const url = `${YOUTUBE_API_BASE}/channels?part=snippet,statistics&id=${channelId}&key=${apiKey}`;
  const res = await fetch(url);
  const data = await res.json();
  return data.items?.[0] ?? null;
}

/**
 * Fetch recent videos from a channel (up to 50 per page).
 */
export async function fetchChannelVideos(
  channelId: string,
  maxResults: number = 50
): Promise<YouTubeVideoItem[]> {
  const apiKey = getApiKey();

  // Step 1: Get video IDs from search
  const searchUrl = `${YOUTUBE_API_BASE}/search?part=snippet&channelId=${channelId}&type=video&order=date&maxResults=${Math.min(maxResults, 50)}&key=${apiKey}`;
  const searchRes = await fetch(searchUrl);
  const searchData = await searchRes.json();

  const videoIds: string[] = (searchData.items ?? []).map(
    (item: { id: { videoId: string } }) => item.id.videoId
  );

  if (videoIds.length === 0) return [];

  // Step 2: Get full video details (stats, duration, etc.)
  const videosUrl = `${YOUTUBE_API_BASE}/videos?part=snippet,statistics,contentDetails&id=${videoIds.join(",")}&key=${apiKey}`;
  const videosRes = await fetch(videosUrl);
  const videosData = await videosRes.json();

  return videosData.items ?? [];
}

/**
 * Parse ISO 8601 duration (PT1H2M3S) to seconds.
 */
export function parseDuration(duration: string): number {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Format subscriber count for display (e.g., "1.2M", "45K").
 */
export function formatCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toString();
}

import { YoutubeTranscript } from "youtube-transcript";

export interface TranscriptSegment {
  text: string;
  offset: number;
  duration: number;
}

/**
 * Fetch transcript for a YouTube video.
 * Returns the full transcript text joined together, or null if unavailable.
 */
export async function fetchTranscript(
  videoId: string
): Promise<string | null> {
  try {
    const segments = await YoutubeTranscript.fetchTranscript(videoId);
    if (!segments || segments.length === 0) return null;

    // Join all segments into a single text block
    return segments.map((s: TranscriptSegment) => s.text).join(" ");
  } catch {
    // Transcript unavailable (live streams, music videos, disabled captions)
    return null;
  }
}

/**
 * Fetch transcripts for multiple videos in parallel with concurrency limit.
 */
export async function fetchTranscriptsBatch(
  videoIds: string[],
  concurrency: number = 5
): Promise<Map<string, string | null>> {
  const results = new Map<string, string | null>();
  const queue = [...videoIds];

  async function worker() {
    while (queue.length > 0) {
      const videoId = queue.shift()!;
      const transcript = await fetchTranscript(videoId);
      results.set(videoId, transcript);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, videoIds.length) },
    () => worker()
  );
  await Promise.all(workers);

  return results;
}

/*
 * Allowed embeds. Only YouTube for now: the stored `src` may be any normal
 * YouTube URL, but it is always rendered through the privacy-enhanced
 * youtube-nocookie.com player with the parsed video id, never the raw URL.
 */

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com", "youtube-nocookie.com"]);
const VIDEO_ID = /^[\w-]{11}$/;

/** The 11-character video id of a YouTube URL, or null for anything else. */
export function youtubeId(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !YOUTUBE_HOSTS.has(url.hostname)) return null;
  let id: string | null = null;
  if (url.hostname === "youtu.be") id = url.pathname.slice(1);
  else if (url.pathname === "/watch") id = url.searchParams.get("v");
  else {
    const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
    id = match?.[1] ?? null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

export function youtubeEmbedUrl(id: string, start = 0): string {
  const params = new URLSearchParams({ rel: "0" });
  if (start > 0) params.set("start", String(start));
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}

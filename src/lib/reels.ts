/** A video played on the site in its own player, never stored: an Instagram reel or a YouTube video */
export type Reel = { kind: "instagram" | "youtube"; id: string; key: string };

/** The reel or post code in an Instagram link: /reel/CODE/, /username/reel/CODE/, /reels/CODE/ or /p/CODE/. */
function reelCode(url: string): string | null {
  return url.match(/instagram\.com\/(?:[^/]+\/)?(?:reels?|p)\/([A-Za-z0-9_-]+)/)?.[1] ?? null;
}

/** The video id in a YouTube link: youtube.com/shorts/ID, youtu.be/ID, youtube.com/watch?v=ID or /embed/ID. */
function youtubeId(url: string): string | null {
  return url.match(/(?:youtube\.com\/(?:shorts\/|embed\/|watch\?(?:.*&)?v=)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)?.[1] ?? null;
}

/** The video a link points to, or null when it can't be played on the site (a Facebook link, a profile) */
export function toReel(url: string): Reel | null {
  const yt = youtubeId(url);
  if (yt) return { kind: "youtube", id: yt, key: `yt-${yt}` };
  const code = reelCode(url);
  return code ? { kind: "instagram", id: code, key: code } : null;
}

/** Instagram lets some reels play only in its own app (often ones with licensed music): their player
 *  shows "Watch on Instagram", and a click would leave the site, so they are left out. Checked once a
 *  day; when Instagram can't be reached the reel is kept. Server only. */
export async function playsHere(reel: Reel): Promise<boolean> {
  if (reel.kind !== "instagram") return true;
  try {
    const res = await fetch(`https://www.instagram.com/reel/${reel.id}/embed/`, {
      headers: { "User-Agent": "Mozilla/5.0" },
      next: { revalidate: 86400 },
    });
    return !res.ok || !(await res.text()).includes("WatchOnInstagram");
  } catch {
    return true;
  }
}

import Image from "next/image";
import type { InstagramSection } from "@/lib/catalog";
import { SECTION_CLASS, SECTION_INNER_CLASS, SectionHeading } from "./home-sections";
import { InstagramReels, type Reel } from "./instagram-reels";

/** The reel or post code in an Instagram link: /reel/CODE/, /username/reel/CODE/, /reels/CODE/ or /p/CODE/. */
function reelCode(url: string): string | null {
  return url.match(/instagram\.com\/(?:[^/]+\/)?(?:reels?|p)\/([A-Za-z0-9_-]+)/)?.[1] ?? null;
}

/** The video id in a YouTube link: youtube.com/shorts/ID, youtu.be/ID, youtube.com/watch?v=ID or /embed/ID. */
function youtubeId(url: string): string | null {
  return url.match(/(?:youtube\.com\/(?:shorts\/|embed\/|watch\?(?:.*&)?v=)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)?.[1] ?? null;
}

/** Up to 5 videos before the footer, as on Mayuri (the Studio allows no more) */
const MAX_REELS = 5;

/** Instagram lets some reels play only in its own app (often ones with licensed music): their player
 *  shows "Watch on Instagram", and a click would leave the site, so they are left out. Checked once a
 *  day; when Instagram can't be reached the reel is kept. */
async function playsHere(reel: Reel): Promise<boolean> {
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

function toReel(url: string): Reel | null {
  const yt = youtubeId(url);
  if (yt) return { kind: "youtube", id: yt, key: `yt-${yt}` };
  const code = reelCode(url);
  return code ? { kind: "instagram", id: code, key: code } : null;
}

/** The homepage's "Follow on Instagram" row (Studio: Homepage, Follow on
 * Instagram), following VSN Vastraa's. Reel links play in Instagram's own
 * player, so no video is ever stored; without reels, the feed photos link to
 * their posts. Renders nothing until the section has reels or photos. */
export async function FollowInstagram({
  section,
  fallbackProfileUrl,
}: {
  section: InstagramSection | null;
  fallbackProfileUrl: string;
}) {
  if (!section) return null;
  const linked = [
    ...new Map(
      section.reels
        .map(toReel)
        .filter((reel): reel is Reel => Boolean(reel))
        .map((reel) => [reel.key, reel])
    ).values(),
  ];
  const plays = await Promise.all(linked.map(playsHere));
  const reels = linked.filter((_, i) => plays[i]).slice(0, MAX_REELS);
  if (!reels.length && !section.photos.length) return null;

  const profileUrl = section.profileUrl || fallbackProfileUrl;
  const heading = section.heading || "Follow Us on Instagram";

  return (
    <section className={SECTION_CLASS}>
      <div className={`${SECTION_INNER_CLASS} mx-auto max-w-[1400px]`}>
        <SectionHeading eyebrow={section.eyebrow || undefined} title={heading} serif />

        {reels.length > 0 ? (
          <InstagramReels
            reels={reels}
            onlyOne={section.playback !== "many"}
            title={`${heading} - Shravs Saree Collection reel`}
          />
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
            {section.photos.map((photo) => (
              <a
                key={photo.url}
                href={photo.postUrl || profileUrl || undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-surface"
              >
                <Image
                  src={photo.url}
                  alt={photo.alt || "Shravs Saree Collection on Instagram"}
                  fill
                  sizes="(min-width: 640px) 16vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </a>
            ))}
          </div>
        )}

        {profileUrl && (
          <div className="mt-4 text-center sm:mt-6">
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Follow ${section.handle || "us"} on Instagram`}
              className="inline-flex h-11 items-center justify-center rounded-md border border-signal bg-cream px-8 text-sm font-medium text-signal transition-colors hover:bg-signal hover:text-paper"
            >
              Follow
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

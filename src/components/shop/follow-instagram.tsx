import Image from "next/image";
import type { InstagramSection } from "@/lib/catalog";
import { SECTION_CLASS, SECTION_INNER_CLASS, SectionHeading } from "./home-sections";
import { InstagramReels } from "./instagram-reels";

/** The reel or post code in an Instagram link: /reel/CODE/, /username/reel/CODE/, /reels/CODE/ or /p/CODE/. */
function reelCode(url: string): string | null {
  return url.match(/instagram\.com\/(?:[^/]+\/)?(?:reels?|p)\/([A-Za-z0-9_-]+)/)?.[1] ?? null;
}

/** The homepage's "Follow on Instagram" row (Studio: Homepage, Follow on
 * Instagram), following VSN Vastraa's. Reel links play in Instagram's own
 * player, so no video is ever stored; without reels, the feed photos link to
 * their posts. Renders nothing until the section has reels or photos. */
export function FollowInstagram({
  section,
  fallbackProfileUrl,
}: {
  section: InstagramSection | null;
  fallbackProfileUrl: string;
}) {
  if (!section) return null;
  const codes = [...new Set(section.reels.map(reelCode).filter((code): code is string => Boolean(code)))];
  if (!codes.length && !section.photos.length) return null;

  const profileUrl = section.profileUrl || fallbackProfileUrl;
  const heading = section.heading || "Follow Us on Instagram";

  return (
    <section className={SECTION_CLASS}>
      <div className={`${SECTION_INNER_CLASS} mx-auto max-w-[1400px]`}>
        <SectionHeading eyebrow={section.eyebrow || undefined} title={heading} serif />

        {codes.length > 0 ? (
          <InstagramReels codes={codes} title={`${heading} - Shravs Saree Collection reel`} />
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
              className="inline-flex h-11 items-center justify-center rounded-md border border-signal bg-cream px-8 text-sm font-medium text-signal transition-colors hover:bg-signal hover:text-paper"
            >
              {section.handle ? `Follow ${section.handle} on Instagram ↗` : "Follow us on Instagram ↗"}
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

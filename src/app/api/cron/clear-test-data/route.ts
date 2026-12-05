import { NextResponse } from "next/server";
import { writeClient } from "@/sanity/write-client";
import { rateLimit } from "@/lib/rate-limit";

/* The test (development) dataset keeps nothing for long: whatever the dev site and local runs save there
   (test orders, edits in the Studio's Test workspace, photos) is deleted an hour after it last changed,
   so the dev site shows the live shop's content (lib/catalog.ts). Called every 15 minutes by
   .github/workflows/clear-test-data.yml. It only ever touches the development dataset, and only what is
   already due, so anyone may call it. */
const test = writeClient.withConfig({ dataset: "development" });
const HOUR = 60 * 60 * 1000;

export async function POST(request: Request) {
  const limited = rateLimit(request, { name: "clear-test-data", max: 5 });
  if (limited) return limited;

  const cutoff = new Date(Date.now() - HOUR).toISOString();
  const due = await test.fetch<{ _id: string; by: string[] }[]>(
    `*[_updatedAt < $cutoff && !(_id in path("_.**"))]{ _id, "by": *[references(^._id)]._id }`,
    { cutoff }
  );

  // A document still referenced by one that stays (changed within the hour) waits until that one goes
  const ids = new Set(due.map((d) => d._id));
  for (let changed = true; changed; ) {
    changed = false;
    for (const d of due) {
      if (ids.has(d._id) && d.by.some((by) => !ids.has(by))) {
        ids.delete(d._id);
        changed = true;
      }
    }
  }

  if (ids.size) {
    const tx = test.transaction();
    for (const id of ids) tx.delete(id);
    await tx.commit();
  }
  return NextResponse.json({ deleted: ids.size, waiting: due.length - ids.size });
}

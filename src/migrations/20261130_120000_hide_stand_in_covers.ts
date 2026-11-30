import type { MigrateUpArgs } from "@payloadcms/db-postgres";

// Four books whose only cover is a WordPress stand-in (a gray "Coming Soon" card, or "Coming Spring 2024 /
// Pre-order now"; the stores show the same) are hidden until the real cover is in (Dustin, 2026-11-30).
// The seed files say the same (`hidden: true`), so a fresh database matches. Each is hidden only while its
// cover is still the stand-in imported from WordPress (same file size), so a real cover an editor has
// uploaded meanwhile is never overruled. To bring one back: upload its cover and untick Hidden in the admin.
const STAND_IN_COVER_BYTES: Record<string, number> = {
  "barbarcia-richard-bowker": 14457,
  "liberty-unleashed-alicia-dean": 8913,
  "the-devils-caldera-patrick-astre": 8913,
  "port-city-rat-trap-gerry-boyle": 12387,
};
// No cache to refresh during the build.
const context = { skipRevalidate: true };

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  for (const [slug, bytes] of Object.entries(STAND_IN_COVER_BYTES)) {
    const book = (await payload.find({ collection: "books", where: { slug: { equals: slug } }, limit: 1, depth: 1, draft: true, req })).docs[0];
    if (!book || book.hidden) continue;
    const cover = book.cover && typeof book.cover === "object" ? book.cover : null;
    if (cover && Number(cover.filesize) !== bytes) {
      payload.logger.info(`Left ${slug} visible: its cover is no longer the stand-in`);
      continue;
    }
    await payload.update({ collection: "books", id: book.id, data: { hidden: true }, context, req });
    payload.logger.info(`Hid ${slug} until its real cover is in`);
  }
}

export async function down(): Promise<void> {
  // Nothing to undo automatically: un-hide a book in the admin once its cover is in.
}

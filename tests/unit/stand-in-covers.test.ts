import path from "node:path";
import { describe, expect, it } from "vitest";
import { readContentFiles, toBookData } from "@/cms/import/fromFiles";
import { filesCatalog } from "@/lib/catalog-files";
import { heroBooks, visibleBooks } from "@/lib/catalog";

// Books whose only cover is a WordPress stand-in ("Coming Soon" or a pre-order card) stay off the site until
// a real cover is uploaded (Dustin, 2026-11-30; migration 20261130_120000_hide_stand_in_covers).
const STAND_IN = ["barbarcia-richard-bowker", "liberty-unleashed-alicia-dean", "the-devils-caldera-patrick-astre", "port-city-rat-trap-gerry-boyle"];

describe("books with only a stand-in cover", () => {
  it("are hidden in the seed a new database is built from, and only they are", () => {
    const { books } = readContentFiles(path.join(process.cwd(), "content"));
    const hidden = books.filter((f) => toBookData(f, [], 0).hidden).map((f) => path.basename(f.file, ".md"));
    expect(hidden.sort()).toEqual([...STAND_IN].sort());
  });

  it("stay out of the file catalog's visible books and the home page's covers", () => {
    const c = filesCatalog();
    const slugOf = (url: string) => url.split("/").filter(Boolean).at(-1);
    const visible = new Set(visibleBooks(c).map((b) => slugOf(b.url)));
    const home = new Set(heroBooks(c, Number.MAX_SAFE_INTEGER).map((b) => slugOf(b.url)));
    for (const slug of STAND_IN) {
      expect(visible.has(slug), slug).toBe(false);
      expect(home.has(slug), slug).toBe(false);
    }
    expect(visible.has("port-city-crossfire-gerry-boyle")).toBe(true);
  });
});

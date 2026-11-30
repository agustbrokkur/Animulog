import { describe, expect, it } from "vitest";
import type { Animu, Entry, Relation, SourceRelation } from "@animulog/shared";
import { makeAnilistSource, makeEntry } from "../testUtils/entryFixtures.ts";
import { makeLibrary } from "../testUtils/testDatabase.ts";
import { addRelation, relationFromAnilistLink, syncSourceRelations } from "./sourceRelations.ts";

const anilistEntry = (anilistId: string, links: SourceRelation[] = []): Entry => makeEntry({ source: makeAnilistSource(anilistId, { relations: links }) });

const libraryOf = (entries: Entry[], relations: Relation[] = []): Animu => ({ ...makeLibrary(entries), relations });

describe("relationFromAnilistLink", () => {
	const [first, second] = [makeEntry(), makeEntry()];

	it("reads a link on A to B as 'B is A's …'", () => {
		expect(relationFromAnilistLink(first.id, "SEQUEL", second.id)).toEqual({ from: first.id, to: second.id, kind: "sequel" });
		expect(relationFromAnilistLink(first.id, "SIDE_STORY", second.id)).toEqual({ from: first.id, to: second.id, kind: "side_story" });
		expect(relationFromAnilistLink(first.id, "SPIN_OFF", second.id)).toEqual({ from: first.id, to: second.id, kind: "spin_off" });
		expect(relationFromAnilistLink(first.id, "ADAPTATION", second.id)).toEqual({ from: first.id, to: second.id, kind: "adaptation" });
		expect(relationFromAnilistLink(first.id, "ALTERNATIVE", second.id)).toEqual({ from: first.id, to: second.id, kind: "alternative" });
	});

	it("stores a prequel or source from the other side", () => {
		expect(relationFromAnilistLink(second.id, "PREQUEL", first.id)).toEqual({ from: first.id, to: second.id, kind: "sequel" });
		expect(relationFromAnilistLink(second.id, "SOURCE", first.id)).toEqual({ from: first.id, to: second.id, kind: "adaptation" });
	});

	it("makes any other type 'related'", () => {
		for (const relationType of ["PARENT", "CHARACTER", "SUMMARY", "COMPILATION", "OTHER"]) {
			expect(relationFromAnilistLink(first.id, relationType, second.id)).toEqual({ from: first.id, to: second.id, kind: "related" });
		}
	});
});

describe("addRelation", () => {
	const [first, second] = [makeEntry(), makeEntry()];

	it("keeps one relation per pair of entries, whichever way round", () => {
		const relations: Relation[] = [{ from: first.id, to: second.id, kind: "sequel" }];
		expect(addRelation(relations, { from: second.id, to: first.id, kind: "alternative" })).toBe(false);
		expect(relations).toEqual([{ from: first.id, to: second.id, kind: "sequel" }]);
	});

	it("replaces a plain 'related' with a specific kind, but never the other way", () => {
		const relations: Relation[] = [{ from: second.id, to: first.id, kind: "related" }];
		expect(addRelation(relations, { from: first.id, to: second.id, kind: "side_story" })).toBe(true);
		expect(addRelation(relations, { from: first.id, to: second.id, kind: "related" })).toBe(false);
		expect(relations).toEqual([{ from: first.id, to: second.id, kind: "side_story" }]);
	});

	it("never relates an entry to itself", () => {
		const relations: Relation[] = [];
		expect(addRelation(relations, { from: first.id, to: first.id, kind: "related" })).toBe(false);
		expect(relations).toEqual([]);
	});
});

describe("syncSourceRelations", () => {
	it("relates the entry to library entries its own source links to, and ignores anime not in the library", () => {
		const firstSeason = anilistEntry("10", [
			{ externalId: "20", relationType: "SEQUEL" },
			{ externalId: "404", relationType: "SIDE_STORY" },
		]);
		const secondSeason = anilistEntry("20");
		const library = libraryOf([firstSeason, secondSeason]);

		expect(syncSourceRelations(library, firstSeason.id)).toBe(1);
		expect(library.relations).toEqual([{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" }]);
	});

	it("also uses links other entries' sources have to it, so the order entries are fetched in doesn't matter", () => {
		const firstSeason = anilistEntry("10", [{ externalId: "20", relationType: "SEQUEL" }]);
		// Fetched before AniList listed its prequel, or matched by hand with no links
		const secondSeason = anilistEntry("20");
		const library = libraryOf([firstSeason, secondSeason]);

		syncSourceRelations(library, secondSeason.id);

		expect(library.relations).toEqual([{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" }]);
	});

	it("never removes or overwrites a relation already there", () => {
		const film = anilistEntry("30", [{ externalId: "10", relationType: "SIDE_STORY" }]);
		const show = anilistEntry("10");
		const unrelatedEntry = makeEntry();
		const existingRelations: Relation[] = [
			{ from: show.id, to: film.id, kind: "spin_off" },
			{ from: show.id, to: unrelatedEntry.id, kind: "related" },
		];
		const library = libraryOf([film, show, unrelatedEntry], [...existingRelations]);

		expect(syncSourceRelations(library, film.id)).toBe(0);
		expect(library.relations).toEqual(existingRelations);
	});

	it("only matches AniList ids against other AniList-matched entries", () => {
		const show = anilistEntry("10", [{ externalId: "20", relationType: "SEQUEL" }]);
		const legacyEntry = makeEntry({ source: { ...makeAnilistSource("20"), provider: "legacy" } });
		const library = libraryOf([show, legacyEntry]);

		expect(syncSourceRelations(library, show.id)).toBe(0);
	});

	it("does nothing for an entry without an AniList source", () => {
		const unmatchedEntry = makeEntry();
		const library = libraryOf([unmatchedEntry, anilistEntry("10")]);
		expect(syncSourceRelations(library, unmatchedEntry.id)).toBe(0);
	});
});

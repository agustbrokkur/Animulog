import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures.ts";
import { buildIndex, type Animu } from "./animu.model.ts";
import { asEntryId, asFranchiseId, asSectionId } from "./ids.ts";

describe("buildIndex", () => {
	const firstSeason = makeEntry({ id: "ent_FIRST" });
	const sequel = makeEntry({ id: "ent_SEQUEL" });
	const library: Animu = {
		entries: { [firstSeason.id]: firstSeason, [sequel.id]: sequel },
		sections: {
			[asSectionId("sec_WATCHED")]: { id: asSectionId("sec_WATCHED"), label: "Watched", description: null, group: "watched", system: false, order: 0, kind: "manual", entryIds: [firstSeason.id] },
			[asSectionId("sec_SMART")]: { id: asSectionId("sec_SMART"), label: "Smart", description: null, group: "other", system: false, order: 1, kind: "smart", filter: {}, sort: { key: "title", direction: "asc" } },
		},
		franchises: {
			[asFranchiseId("fr_SERIES")]: { id: asFranchiseId("fr_SERIES"), title: "Series", coverUrl: null, entryIds: [firstSeason.id, sequel.id] },
		},
		relations: [{ from: firstSeason.id, to: sequel.id, kind: "sequel" }],
	};

	it("looks up each entry's manual sections, ignoring smart sections", () => {
		const libraryIndex = buildIndex(library);
		expect(libraryIndex.sectionsByEntry.get(firstSeason.id)).toEqual(["sec_WATCHED"]);
		expect(libraryIndex.sectionsByEntry.get(sequel.id)).toBeUndefined();
	});

	it("looks up each entry's franchise", () => {
		expect(buildIndex(library).franchiseByEntry.get(sequel.id)).toBe("fr_SERIES");
	});

	it("adds the reverse of every relation, marked as inverse", () => {
		const libraryIndex = buildIndex(library);
		expect(libraryIndex.neighbours.get(firstSeason.id)).toEqual([{ id: sequel.id, kind: "sequel", inverse: false }]);
		expect(libraryIndex.neighbours.get(asEntryId("ent_SEQUEL"))).toEqual([{ id: firstSeason.id, kind: "sequel", inverse: true }]);
	});
});

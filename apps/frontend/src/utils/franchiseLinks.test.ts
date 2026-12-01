import { describe, expect, it } from "vitest";
import { type Animu, asFranchiseId, type Entry, type Relation } from "@animulog/shared";
import { makeEntry } from "../testUtils/entryFixtures";
import { franchiseLinkForEntry, suggestedFranchisePath } from "./franchiseLinks";

const libraryOf = (entries: Entry[], relations: Relation[], franchises: Animu["franchises"] = {}): Animu => ({
	entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
	sections: {},
	franchises,
	relations,
	dismissedRelations: [],
	dismissedFranchiseSuggestions: [],
});

describe("franchiseLinkForEntry", () => {
	const firstSeason = makeEntry({ title: "Show", source: { airedFrom: 1 } });
	const secondSeason = makeEntry({ title: "Show 2", source: { airedFrom: 2 } });
	const unrelated = makeEntry({ title: "Other" });
	const sequel: Relation = { from: firstSeason.id, to: secondSeason.id, kind: "sequel" };

	it("links an entry in a suggestion to the suggested franchise's page, with the other entries in watch order", () => {
		const library = libraryOf([firstSeason, secondSeason, unrelated], [sequel]);
		const link = franchiseLinkForEntry(library, secondSeason.id);
		expect(link).toEqual({ title: "Show", path: `/franchises/suggested/${firstSeason.id}`, suggested: true, otherEntryIds: [firstSeason.id] });
		expect(franchiseLinkForEntry(library, unrelated.id)).toBeNull();
	});

	it("links an entry in a saved franchise to that franchise's page", () => {
		const franchiseId = asFranchiseId("fr_SAVED");
		const library = libraryOf([firstSeason, secondSeason], [sequel], {
			[franchiseId]: { id: franchiseId, title: "Saved", coverUrl: null, entryIds: [firstSeason.id, secondSeason.id] },
		});
		expect(franchiseLinkForEntry(library, firstSeason.id)).toMatchObject({ path: "/franchises/fr_SAVED", suggested: false, otherEntryIds: [secondSeason.id] });
	});

	it("builds a suggested franchise's path from its first entry", () => {
		expect(suggestedFranchisePath({ key: "a,b", entryIds: [secondSeason.id, firstSeason.id], franchiseId: null, title: "Show" })).toBe(
			`/franchises/suggested/${secondSeason.id}`,
		);
	});
});

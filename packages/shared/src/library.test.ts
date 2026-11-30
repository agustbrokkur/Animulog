import { describe, expect, it } from "vitest";
import type { Entry } from "./entry.ts";
import { EMPTY_FILTERS } from "./filters.ts";
import { asEntryId, asFranchiseId, asSectionId, UNSORTED_SECTION_ID } from "./ids.ts";
import { buildIndex, sectionedEntryIds, sortedSections, type Animu, type Section } from "./library.ts";

const makeEntry = (rawId: string): Entry => ({
	id: asEntryId(rawId),
	mediaType: "tv",
	title: rawId,
	status: "backlog",
	favorite: false,
	note: null,
	score: null,
	progress: null,
	coverOverride: null,
	totalEpisodesOverride: null,
	tags: [],
	source: null,
	timestamps: { added: 1, updated: 1, firstStarted: null, lastStarted: null, firstFinished: null, lastFinished: null, finishedCount: 0, lastDropped: null },
});

const firstSeason = makeEntry("ent_FIRST");
const sequel = makeEntry("ent_SEQUEL");
const watchedSectionId = asSectionId("sec_WATCHED");
const smartSectionId = asSectionId("sec_SMART");
const seriesFranchiseId = asFranchiseId("fr_SERIES");

const library: Animu = {
	entries: { [firstSeason.id]: firstSeason, [sequel.id]: sequel },
	sections: {
		[smartSectionId]: { id: smartSectionId, label: "Smart", description: null, group: "other", system: false, order: 1, kind: "smart", filter: EMPTY_FILTERS, sort: { key: "title", direction: "asc" } },
		[watchedSectionId]: { id: watchedSectionId, label: "Watched", description: null, group: "watched", system: false, order: 0, kind: "manual", entryIds: [firstSeason.id] },
	},
	franchises: {
		[seriesFranchiseId]: { id: seriesFranchiseId, title: "Series", coverUrl: null, entryIds: [firstSeason.id, sequel.id] },
	},
	relations: [{ from: firstSeason.id, to: sequel.id, kind: "sequel" }],
	dismissedRelations: [],
	dismissedFranchiseSuggestions: [],
};

describe("buildIndex", () => {
	it("looks up each entry's manual sections, ignoring smart sections", () => {
		const libraryIndex = buildIndex(library);
		expect(libraryIndex.sectionsByEntry.get(firstSeason.id)).toEqual([watchedSectionId]);
		expect(libraryIndex.sectionsByEntry.get(sequel.id)).toBeUndefined();
	});

	it("looks up each entry's franchise", () => {
		expect(buildIndex(library).franchiseByEntry.get(sequel.id)).toBe(seriesFranchiseId);
	});

	it("adds the reverse of every relation, marked as inverse", () => {
		const libraryIndex = buildIndex(library);
		expect(libraryIndex.neighbours.get(firstSeason.id)).toEqual([{ id: sequel.id, kind: "sequel", inverse: false }]);
		expect(libraryIndex.neighbours.get(sequel.id)).toEqual([{ id: firstSeason.id, kind: "sequel", inverse: true }]);
	});
});

describe("section helpers", () => {
	it("orders sections by their order field", () => {
		expect(sortedSections(library.sections).map((section: Section) => section.label)).toEqual(["Watched", "Smart"]);
	});

	it("counts entries in manual sections as sectioned, but not ones only in Unsorted", () => {
		const unsortedEntry = makeEntry("ent_UNSORTED");
		const sections: Animu["sections"] = {
			...library.sections,
			[UNSORTED_SECTION_ID]: { id: UNSORTED_SECTION_ID, label: "Unsorted", description: null, group: "other", system: true, order: 2, kind: "manual", entryIds: [unsortedEntry.id] },
		};
		expect([...sectionedEntryIds(sections)]).toEqual([firstSeason.id]);
	});
});

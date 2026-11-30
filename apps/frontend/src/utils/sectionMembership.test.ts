import { describe, expect, it } from "vitest";
import { type Animu, asSectionId, EMPTY_FILTERS, type ManualSection, type SmartSection } from "@animulog/shared";
import { makeEntry } from "../testUtils/entryFixtures";
import { sectionEntryIds } from "./sectionMembership";

describe("sectionEntryIds", () => {
	const ratedFilm = makeEntry({ title: "Rated film", mediaType: "film", score: 7 });
	const favouriteFilm = makeEntry({ title: "Favourite film", mediaType: "film", score: 9 });
	const show = makeEntry({ title: "Show", mediaType: "tv", score: 10 });

	const manualSection: ManualSection = { id: asSectionId("sec_MANUAL"), label: "Manual", description: null, group: "backlog", system: false, order: 0, kind: "manual", entryIds: [show.id, ratedFilm.id] };
	const filmsByScore: SmartSection = {
		id: asSectionId("sec_FILMS"),
		label: "Films",
		description: null,
		group: "other",
		system: false,
		order: 1,
		kind: "smart",
		filter: { ...EMPTY_FILTERS, mediaTypes: ["film"] },
		sort: { key: "score", direction: "desc" },
	};
	const library: Animu = {
		entries: { [ratedFilm.id]: ratedFilm, [favouriteFilm.id]: favouriteFilm, [show.id]: show },
		sections: { [manualSection.id]: manualSection, [filmsByScore.id]: filmsByScore },
		franchises: {},
		relations: [],
		dismissedRelations: [],
		dismissedFranchiseSuggestions: [],
	};

	it("returns a manual section's stored entries in their order", () => {
		expect(sectionEntryIds(manualSection, library)).toEqual([show.id, ratedFilm.id]);
	});

	it("works out a smart section's entries from its rule, in its sort order (F6)", () => {
		expect(sectionEntryIds(filmsByScore, library)).toEqual([favouriteFilm.id, ratedFilm.id]);
	});

	it("follows the library when it changes", () => {
		const changedFilm = { ...favouriteFilm, mediaType: "tv" as const };
		const changedLibrary: Animu = { ...library, entries: { ...library.entries, [changedFilm.id]: changedFilm } };
		expect(sectionEntryIds(filmsByScore, changedLibrary)).toEqual([ratedFilm.id]);
		expect(sectionEntryIds(filmsByScore, library)).toEqual([favouriteFilm.id, ratedFilm.id]);
	});
});

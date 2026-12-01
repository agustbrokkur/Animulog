import { describe, expect, it } from "vitest";
import { type Animu, asFranchiseId, asSectionId, EMPTY_FILTERS, type Franchise, type ManualSection, type SmartSection } from "@animulog/shared";
import { makeEntry } from "../testUtils/entryFixtures";
import { buildPaletteItems, createPaletteSearch, type PaletteGroup } from "./paletteItems";

const groupLabels = (groups: PaletteGroup[]) => groups.map((group) => group.label);
const itemLabels = (groups: PaletteGroup[], groupLabel: string) => groups.find((group) => group.label === groupLabel)?.items.map((item) => item.label) ?? [];

describe("command palette items", () => {
	const bebop = makeEntry({ title: "Cowboy Bebop", mediaType: "tv", status: "watched", source: { englishTitle: "Cowboy Bebop", japaneseTitle: "カウボーイビバップ", airedFrom: Date.UTC(1998, 3, 3) } });
	const trigun = makeEntry({ title: "Trigun", status: "backlog" });
	const manualSection: ManualSection = { id: asSectionId("sec_WATCHING"), label: "Currently watching", description: null, group: "watching", system: false, order: 0, kind: "manual", entryIds: [] };
	const smartSection: SmartSection = {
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
	const franchise: Franchise = { id: asFranchiseId("fr_BEBOP"), title: "Bebop", coverUrl: null, entryIds: [bebop.id] };
	const library: Animu = {
		entries: { [bebop.id]: bebop, [trigun.id]: trigun },
		sections: { [manualSection.id]: manualSection, [smartSection.id]: smartSection },
		franchises: { [franchise.id]: franchise },
		relations: [],
		dismissedRelations: [],
		dismissedFranchiseSuggestions: [],
	};
	const search = createPaletteSearch(buildPaletteItems(library));

	it("lists the commands, then the pages, when nothing is typed", () => {
		const groups = search("  ");
		expect(groupLabels(groups)).toEqual(["Commands", "Pages"]);
		expect(itemLabels(groups, "Commands")).toEqual(["Add entry", "Fetch missing sources", "Back up now", "Keyboard shortcuts"]);
		expect(itemLabels(groups, "Pages")[0]).toBe("Overview");
	});

	it("puts the group with the best match first", () => {
		expect(groupLabels(search("cowboy"))[0]).toBe("Entries");
		expect(groupLabels(search("settings"))[0]).toBe("Pages");
	});

	it("finds an entry by its Japanese title and describes it", () => {
		const groups = search("カウボーイ");
		expect(itemLabels(groups, "Entries")).toEqual(["Cowboy Bebop"]);
		expect(groups.find((group) => group.label === "Entries")?.items[0].detail).toBe("TV · 1998 · Watched");
	});

	it("matches one or two characters as plain text, starts before contains", () => {
		expect(itemLabels(search("ig"), "Entries")).toEqual(["Trigun"]);
		expect(itemLabels(search("ig"), "Franchises")).toEqual([]);

		const roboticsNotes = makeEntry({ title: "Robotics;Notes" });
		const bocchi = makeEntry({ title: "Bocchi the Rock!" });
		const twoEntryLibrary: Animu = { ...library, entries: { [roboticsNotes.id]: roboticsNotes, [bocchi.id]: bocchi } };
		expect(itemLabels(createPaletteSearch(buildPaletteItems(twoEntryLibrary))("bo"), "Entries")).toEqual(["Bocchi the Rock!", "Robotics;Notes"]);
	});

	it("puts titles that start with the search before shorter ones that only contain it", () => {
		const kuuteiDragons = makeEntry({ title: "Kuutei Dragons" });
		const dragonBallSuper = makeEntry({ title: "Dragon Ball Super" });
		const dragonLibrary: Animu = { ...library, entries: { [kuuteiDragons.id]: kuuteiDragons, [dragonBallSuper.id]: dragonBallSuper } };
		expect(itemLabels(createPaletteSearch(buildPaletteItems(dragonLibrary))("dragon"), "Entries")).toEqual(["Dragon Ball Super", "Kuutei Dragons"]);
	});

	it("labels smart sections and links sections, franchises and entries", () => {
		const items = buildPaletteItems(library);
		expect(items.find((item) => item.label === "Films")?.detail).toBe("Other · Smart");
		expect(items.find((item) => item.label === "Currently watching")?.action).toEqual({ type: "navigate", path: "/sections/sec_WATCHING" });
		expect(items.find((item) => item.label === "Bebop")?.action).toEqual({ type: "navigate", path: "/franchises/fr_BEBOP" });
		expect(items.find((item) => item.label === "Trigun")?.action).toEqual({ type: "openEntry", entryId: trigun.id });
	});

	it("shows at most 8 entries", () => {
		const manyEntries = Array.from({ length: 12 }, (_unused, index) => makeEntry({ title: `Gundam ${index + 1}` }));
		const bigLibrary: Animu = { ...library, entries: Object.fromEntries(manyEntries.map((entry) => [entry.id, entry])) };
		expect(itemLabels(createPaletteSearch(buildPaletteItems(bigLibrary))("gundam"), "Entries")).toHaveLength(8);
	});

	it("still offers commands and pages before the library has loaded", () => {
		expect(groupLabels(createPaletteSearch(buildPaletteItems(undefined))(""))).toEqual(["Commands", "Pages"]);
	});
});

import { describe, expect, it } from "vitest";
import { BUILT_IN_SHELF_IDS, DEFAULT_OVERVIEW_SHELVES, newCustomShelfId, type OverviewShelf, withOverviewShelfDefaults } from "./overviewShelves.ts";
import { EMPTY_FILTERS } from "./filters.ts";

describe("withOverviewShelfDefaults", () => {
	it("gives the default shelves when none are stored", () => {
		expect(withOverviewShelfDefaults(undefined)).toEqual(DEFAULT_OVERVIEW_SHELVES);
	});

	it("keeps the stored order, puts missing built-in shelves at their default place, and drops unknown ones", () => {
		const custom: OverviewShelf = {
			kind: "custom",
			id: "shelf_a",
			title: "Mine",
			filter: EMPTY_FILTERS,
			sort: { key: "title", direction: "asc" },
			visible: true,
			startRandom: false,
		};
		const stored = [
			{ kind: "builtIn", id: "sections", visible: false, startRandom: false },
			custom,
			{ kind: "builtIn", id: "retired", visible: true, startRandom: false },
		] as OverviewShelf[];
		const shelves = withOverviewShelfDefaults(stored);
		expect(shelves.map((shelf) => shelf.id)).toEqual(["continueWatching", "upNextInFranchises", "highlyRated", "backlogFilms", "recentlyAdded", "sections", "shelf_a"]);
		expect(shelves.find((shelf) => shelf.id === "sections")?.visible).toBe(false);
		expect(shelves.filter((shelf) => shelf.kind === "builtIn")).toHaveLength(BUILT_IN_SHELF_IDS.length);
	});

	it("fills in filter fields a custom shelf was saved without", () => {
		const { seenRange: _seenRange, ...oldFilter } = EMPTY_FILTERS;
		const stored = [
			{ kind: "custom", id: "shelf_b", title: "Old", filter: oldFilter, sort: { key: "title", direction: "asc" }, visible: true, startRandom: false },
		] as OverviewShelf[];
		const custom = withOverviewShelfDefaults(stored).find((shelf) => shelf.id === "shelf_b");
		expect(custom?.kind === "custom" && custom.filter.seenRange).toEqual(EMPTY_FILTERS.seenRange);
	});
});

describe("newCustomShelfId", () => {
	it("makes an id in the stored format that isn't taken", () => {
		const randomValues = [0, 0, 0.5];
		const shelfId = newCustomShelfId(
			[{ kind: "custom", id: "shelf_0", title: "Taken", filter: EMPTY_FILTERS, sort: { key: "title", direction: "asc" }, visible: true, startRandom: false }],
			() => randomValues.shift() ?? 0.5,
		);
		expect(shelfId).toMatch(/^shelf_[a-z0-9]+$/);
		expect(shelfId).not.toBe("shelf_0");
	});
});

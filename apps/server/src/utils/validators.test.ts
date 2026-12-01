import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS } from "@animulog/shared";
import {
	isValidOptionalScore,
	isValidOptionalWholeNumber,
	isValidString,
	isValidUrl,
	validateCreateEntry,
	validateEntryFilters,
	validateEntryPatch,
	validateEntrySource,
	validateImportRows,
} from "./validators.ts";
import { makeAnilistSource } from "../testUtils/entryFixtures.ts";

describe("basic checks", () => {
	it("rejects non-strings instead of throwing (B2)", () => {
		expect(isValidString(123)).toBe(false);
		expect(isValidString(null)).toBe(false);
		expect(isValidString("   ")).toBe(false);
		expect(isValidString("Title")).toBe(true);
	});

	it("only accepts null or a score from 1 to 10", () => {
		expect(isValidOptionalScore(null)).toBe(true);
		expect(isValidOptionalScore(8.5)).toBe(true);
		expect(isValidOptionalScore(0)).toBe(false);
		expect(isValidOptionalScore(11)).toBe(false);
		expect(isValidOptionalScore(Number.NaN)).toBe(false);
	});

	it("only accepts null or a whole number ≥ 0 for counts", () => {
		expect(isValidOptionalWholeNumber(null)).toBe(true);
		expect(isValidOptionalWholeNumber(0)).toBe(true);
		expect(isValidOptionalWholeNumber(-1)).toBe(false);
		expect(isValidOptionalWholeNumber(1.5)).toBe(false);
	});

	it("accepts null or a parseable URL", () => {
		expect(isValidUrl(null)).toBe(true);
		expect(isValidUrl("https://example.com/cover.jpg")).toBe(true);
		expect(isValidUrl("not a url")).toBe(false);
	});
});

describe("validateEntrySource", () => {
	it("accepts air dates before 1970, which are negative timestamps", () => {
		const airedIn1963 = makeAnilistSource("1", { airedFrom: Date.UTC(1963, 2, 24), airedTo: Date.UTC(1963, 2, 24) });
		expect(validateEntrySource(airedIn1963)).toBeNull();
	});

	it("rejects an air date that isn't a finite number", () => {
		expect(validateEntrySource(makeAnilistSource("1", { airedFrom: Number.NaN }))).toBe("Invalid airedFrom");
		expect(validateEntrySource(makeAnilistSource("1", { airedTo: Number.POSITIVE_INFINITY }))).toBe("Invalid airedTo");
	});
});

describe("validateEntryPatch", () => {
	it("accepts a partial patch", () => {
		expect(validateEntryPatch({ progress: 4 })).toBeNull();
		expect(validateEntryPatch({ timestamps: { finishedCount: 2, lastFinished: null } })).toBeNull();
	});

	it("rejects unknown fields, including ones the server sets itself", () => {
		expect(validateEntryPatch({ displayTitle: "x" })).toBe('Unknown field "displayTitle"');
		expect(validateEntryPatch({ source: null })).toBe('Unknown field "source"');
		expect(validateEntryPatch({ timestamps: { updated: 5 } })).toBe('Unknown field "timestamps.updated"');
	});

	it("rejects wrong values", () => {
		expect(validateEntryPatch({ status: "finished" })).toBe("Invalid status");
		expect(validateEntryPatch({ timestamps: { finishedCount: -1 } })).toBe('Invalid "timestamps.finishedCount"');
		expect(validateEntryPatch([])).toBe("Invalid entry patch");
	});
});

describe("validateCreateEntry", () => {
	const validNewEntry = {
		mediaType: "tv",
		title: "New show",
		favorite: false,
		note: null,
		score: null,
		progress: null,
		coverOverride: null,
		totalEpisodesOverride: null,
		tags: [],
	};

	it("lets status be left out (the route uses the default from Settings)", () => {
		expect(validateCreateEntry(validNewEntry)).toBeNull();
	});

	it("names the first invalid field", () => {
		expect(validateCreateEntry({ ...validNewEntry, title: 42 })).toBe("Invalid title");
	});
});

describe("validateImportRows (B1)", () => {
	const validRow = {
		title: "Mushishi",
		status: "watched",
		mediaType: "tv",
		progress: 26,
		totalEpisodesOverride: null,
		note: null,
		favorite: false,
		matchedEntryId: null,
	};
	const everyEntryExists = () => true;

	it("accepts valid rows, including an empty list", () => {
		expect(validateImportRows([validRow, { ...validRow, matchedEntryId: "ent_A" }], everyEntryExists)).toBeNull();
		expect(validateImportRows([], everyEntryExists)).toBeNull();
	});

	it("names every bad row by number and title, with the bad fields", () => {
		const validationMessage = validateImportRows(
			[validRow, { ...validRow, status: "finished", progress: -2 }, { ...validRow, title: "" }, "not a row"],
			everyEntryExists,
		);
		expect(validationMessage).toContain('row 2 ("Mushishi"): invalid status, progress');
		expect(validationMessage).toContain("row 3: invalid title");
		expect(validationMessage).toContain("row 4: not a row");
		expect(validationMessage).not.toContain("row 1");
	});

	it("rejects a row whose matched entry was deleted after the preview", () => {
		const validationMessage = validateImportRows([{ ...validRow, matchedEntryId: "ent_GONE" }], (entryId) => entryId !== "ent_GONE");
		expect(validationMessage).toContain("row 1 (\"Mushishi\"): the entry it updates no longer exists");
	});

	it("rejects a body that isn't a list", () => {
		expect(validateImportRows({ rows: [] }, everyEntryExists)).toBe("Invalid import rows");
	});
});

describe("validateEntryFilters (F6)", () => {
	it("accepts the empty filters and a filled-in one", () => {
		expect(validateEntryFilters(EMPTY_FILTERS)).toBeNull();
		expect(
			validateEntryFilters({ ...EMPTY_FILTERS, statuses: ["watched"], genres: ["Drama"], unsectionedOnly: true, scoreRange: { min: 7, max: null }, airedRange: { from: 0, to: 86_400_000 } }),
		).toBeNull();
	});

	it("rejects unknown or missing fields, bad values and backwards ranges", () => {
		expect(validateEntryFilters(null)).not.toBeNull();
		expect(validateEntryFilters({ ...EMPTY_FILTERS, extra: 1 })).toMatch(/extra/);
		const { favoriteOnly: _favoriteOnly, ...filtersWithoutFavorite } = EMPTY_FILTERS;
		expect(validateEntryFilters(filtersWithoutFavorite)).toMatch(/favoriteOnly/);
		expect(validateEntryFilters({ ...EMPTY_FILTERS, mediaTypes: ["book"] })).toMatch(/mediaTypes/);
		expect(validateEntryFilters({ ...EMPTY_FILTERS, scoreRange: { min: 8, max: 3 } })).toMatch(/scoreRange/);
		expect(validateEntryFilters({ ...EMPTY_FILTERS, airedRange: { from: null, to: null, extra: 1 } })).toMatch(/airedRange/);
	});
});

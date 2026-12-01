import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, type EntryFilters } from "@animulog/shared";
import { filterQueryOf, formatSort, parseSort, parseViewMode, readFilters, writeFilters } from "./listUrlParams";

const writtenQuery = (filters: EntryFilters, startingQuery = ""): string => {
	const params = new URLSearchParams(startingQuery);
	writeFilters(params, filters);
	return params.toString();
};

describe("list URL filters", () => {
	const everyFilter: EntryFilters = {
		mediaTypes: ["film", "ova"],
		statuses: ["backlog"],
		genres: ["Slice of Life", "Drama"],
		studios: ["Studio, Inc. & Co"],
		tags: ["comfy"],
		favoriteOnly: true,
		unsectionedOnly: true,
		followsWatchedOnly: true,
		episodeRange: { min: null, max: 12 },
		scoreRange: { min: 7, max: 10 },
		communityScoreRange: { min: 7.5, max: null },
		seenRange: { min: 0, max: 0 },
		airedRange: { from: Date.UTC(2020, 0, 1), to: null },
		startedRange: { from: Date.UTC(2024, 4, 10), to: Date.UTC(2024, 5, 30) },
		finishedRange: { from: null, to: Date.UTC(2023, 11, 31) },
		droppedRange: { from: null, to: null },
	};

	it("round-trips every filter, including commas and ampersands in names", () => {
		expect(readFilters(new URLSearchParams(writtenQuery(everyFilter)))).toEqual(everyFilter);
	});

	it("writes nothing for empty filters and reads an empty query as empty filters", () => {
		expect(writtenQuery(EMPTY_FILTERS)).toBe("");
		expect(readFilters(new URLSearchParams(""))).toEqual(EMPTY_FILTERS);
	});

	it("writes readable values", () => {
		const query = new URLSearchParams(writtenQuery(everyFilter));
		expect(query.getAll("type")).toEqual(["film", "ova"]);
		expect(query.get("score")).toBe("7..10");
		expect(query.get("episodes")).toBe("..12");
		expect(query.get("aired")).toBe("2020-01-01..");
		expect(query.get("favorite")).toBe("1");
		expect(query.get("unsectioned")).toBe("1");
	});

	it("keeps other parameters and replaces old filter values", () => {
		const query = new URLSearchParams(writtenQuery({ ...EMPTY_FILTERS, statuses: ["watching"] }, "q=bebop&status=backlog&sort=title-asc"));
		expect(query.get("q")).toBe("bebop");
		expect(query.get("sort")).toBe("title-asc");
		expect(query.getAll("status")).toEqual(["watching"]);
	});

	it("ignores values it doesn't recognise", () => {
		const filters = readFilters(new URLSearchParams("status=watching&status=nonsense&type=movie&score=-3..abc&episodes=12&aired=2020-13..&favorite=yes&genre="));
		expect(filters).toEqual({ ...EMPTY_FILTERS, statuses: ["watching"] });
	});

	it("drops repeated values", () => {
		expect(readFilters(new URLSearchParams("genre=Drama&genre=Drama")).genres).toEqual(["Drama"]);
	});

	it("gives the same filter query whatever else is in the URL", () => {
		expect(filterQueryOf(new URLSearchParams("q=a&status=backlog&view=list"))).toBe(filterQueryOf(new URLSearchParams("status=backlog&q=b")));
	});
});

describe("list URL sort and view", () => {
	it("round-trips a sort", () => {
		expect(parseSort(formatSort({ key: "addedAt", direction: "desc" }))).toEqual({ key: "addedAt", direction: "desc" });
		expect(formatSort({ key: "score", direction: "asc" })).toBe("score-asc");
	});

	it("rejects unknown sort keys and directions", () => {
		expect(parseSort(null)).toBeNull();
		expect(parseSort("score")).toBeNull();
		expect(parseSort("popularity-desc")).toBeNull();
		expect(parseSort("score-sideways")).toBeNull();
	});

	it("accepts only known view modes", () => {
		expect(parseViewMode("list")).toBe("list");
		expect(parseViewMode("table")).toBeNull();
		expect(parseViewMode(null)).toBeNull();
	});
});

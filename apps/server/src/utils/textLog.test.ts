import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures.ts";
import { escapeLogField, formatLog, parseLog, unescapeLogField } from "./textLog.ts";

describe("escapeLogField / unescapeLogField", () => {
	it.each([
		["plain text", "Cowboy Bebop"],
		["a tab", "Title\twith tab"],
		["newlines", "Line one\nLine two\r\nLine three"],
		["a literal backslash before t", "C:\\temp\\notes"],
		["a backslash at the end", "ends with \\"],
	])("round-trips %s", (_description, original) => {
		const escaped = escapeLogField(original);
		expect(escaped).not.toMatch(/[\t\n\r]/);
		expect(unescapeLogField(escaped)).toBe(original);
	});

	it("leaves a backslash before any other character alone", () => {
		expect(unescapeLogField("a\\b")).toBe("a\\b");
	});
});

describe("formatLog → parseLog", () => {
	it("round-trips titles and notes with tabs, newlines and backslashes", () => {
		const trickyEntry = makeEntry({ title: "Tab\there", note: "First line\nSecond\tline \\n literal", status: "watching", progress: 3, favorite: true, mediaType: "ova" });
		const [parsedRow] = parseLog(formatLog([trickyEntry]), []);

		expect(parsedRow).toEqual({
			title: "Tab\there",
			status: "watching",
			mediaType: "ova",
			progress: 3,
			totalEpisodesOverride: null,
			note: "First line\nSecond\tline \\n literal",
			favorite: true,
			matchedEntryId: null,
		});
	});

	it("keeps every entry under its status header", () => {
		const entries = [makeEntry({ status: "dropped" }), makeEntry({ status: "on_hold" }), makeEntry({ status: "unsorted" })];
		const parsedStatuses = parseLog(formatLog(entries), []).map((row) => row.status);
		expect(parsedStatuses.sort()).toEqual(["dropped", "on_hold", "unsorted"]);
	});

	it("writes unknown counts as ? and reads them back as null", () => {
		const exportedText = formatLog([makeEntry({ status: "backlog", progress: null })]);
		expect(exportedText).toContain("?/?");
		expect(parseLog(exportedText, [])[0].progress).toBeNull();
	});

	it("uses the override, then the source, for the total episodes", () => {
		const exportedText = formatLog([makeEntry({ status: "backlog", progress: 2, totalEpisodesOverride: 12 })]);
		expect(parseLog(exportedText, [])[0].totalEpisodesOverride).toBe(12);
	});
});

describe("parseLog", () => {
	it("matches existing entries by title, ignoring case", () => {
		const existingEntry = makeEntry({ title: "Mushishi" });
		const [parsedRow] = parseLog("-----Watched-----:\n[tv]\tMUSHISHI\t26/26\t\t", [existingEntry]);
		expect(parsedRow.matchedEntryId).toBe(existingEntry.id);
		expect(parsedRow.status).toBe("watched");
	});

	it("skips lines without a title and falls back to 'other' for an unknown media type", () => {
		const parsedRows = parseLog("-----Backlog-----:\n[tv]\t\t1/2\n[movie]\tSome Film\t?/?\t\t", []);
		expect(parsedRows).toHaveLength(1);
		expect(parsedRows[0].mediaType).toBe("other");
	});
});

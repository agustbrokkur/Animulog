import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures";
import { sortEntries } from "./sortEntries";

const titlesOf = (entries: { title: string }[]) => entries.map((entry) => entry.title);

describe("sortEntries", () => {
	const bocchi = makeEntry({ title: "bocchi", score: 9, timestamps: { lastFinished: 300 } });
	const akira = makeEntry({ title: "Akira", score: 7, timestamps: { lastFinished: 100 } });
	const unscored = makeEntry({ title: "Cowboy Bebop", score: null, timestamps: { lastFinished: null } });

	it("keeps custom order as given, or reversed for descending", () => {
		const entries = [bocchi, akira, unscored];
		expect(sortEntries(entries, { key: "custom", direction: "asc" })).toBe(entries);
		expect(titlesOf(sortEntries(entries, { key: "custom", direction: "desc" }))).toEqual(["Cowboy Bebop", "Akira", "bocchi"]);
	});

	it("sorts titles alphabetically, ignoring case", () => {
		expect(titlesOf(sortEntries([unscored, bocchi, akira], { key: "title", direction: "asc" }))).toEqual(["Akira", "bocchi", "Cowboy Bebop"]);
	});

	it("puts entries missing the sorted value last in both directions", () => {
		expect(titlesOf(sortEntries([unscored, akira, bocchi], { key: "score", direction: "asc" }))).toEqual(["Akira", "bocchi", "Cowboy Bebop"]);
		expect(titlesOf(sortEntries([unscored, akira, bocchi], { key: "score", direction: "desc" }))).toEqual(["bocchi", "Akira", "Cowboy Bebop"]);
	});

	it("sorts by finish date using lastFinished (filled in by C6)", () => {
		expect(titlesOf(sortEntries([akira, unscored, bocchi], { key: "finishedAt", direction: "desc" }))).toEqual(["bocchi", "Akira", "Cowboy Bebop"]);
	});

	it("doesn't change the array it was given", () => {
		const entries = [bocchi, akira];
		sortEntries(entries, { key: "title", direction: "asc" });
		expect(titlesOf(entries)).toEqual(["bocchi", "Akira"]);
	});
});

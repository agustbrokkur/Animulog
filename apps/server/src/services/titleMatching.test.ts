import { describe, expect, it } from "vitest";
import { MIN_TITLE_SIMILARITY, confidentMatch, normalizeTitle, rankMatches, titleSimilarity } from "./titleMatching.ts";

describe("normalizeTitle", () => {
	it("folds case, accents, full-width letters and punctuation", () => {
		expect(normalizeTitle("Bocchi the Rock!")).toBe("bocchi the rock");
		expect(normalizeTitle("Kimyō  na—Bōken")).toBe("kimyo na boken");
		expect(normalizeTitle("ＪｏＪｏ")).toBe("jojo");
	});

	it("keeps Japanese script", () => {
		expect(normalizeTitle("蟲師")).toBe("蟲師");
	});
});

describe("titleSimilarity", () => {
	it("is 1 for titles that only differ in case or punctuation", () => {
		expect(titleSimilarity("Bocchi the Rock!", "BOCCHI THE ROCK")).toBe(1);
	});

	it("is 0 when there's nothing to compare", () => {
		expect(titleSimilarity("", "Akira")).toBe(0);
		expect(titleSimilarity("!!", "Akira")).toBe(0);
	});

	it("trusts the same title with a year or number added", () => {
		expect(titleSimilarity("JoJo no Kimyou na Bouken [6] (1993)", "JoJo no Kimyou na Bouken (1993)")).toBeGreaterThanOrEqual(MIN_TITLE_SIMILARITY);
	});

	it("doesn't trust a different title that contains the entry's title", () => {
		expect(titleSimilarity("Monogatari", "Bakemonogatari")).toBeLessThan(MIN_TITLE_SIMILARITY);
		expect(titleSimilarity("Clannad", "Clannad: After Story")).toBeLessThan(MIN_TITLE_SIMILARITY);
	});

	it("doesn't trust another arc of the same series", () => {
		expect(titleSimilarity("Devilman: Yochou Sirene-hen", "Devilman: Tanjou-hen")).toBeLessThan(MIN_TITLE_SIMILARITY);
	});
});

describe("rankMatches", () => {
	it("prefers the result whose format fits when the titles are equally close", () => {
		const rankedMatches = rankMatches("Akira", "film", [
			{ item: "akira-tv", titles: ["Akira"], format: "TV" },
			{ item: "akira-movie", titles: ["Akira"], format: "MOVIE" },
		]);
		expect(rankedMatches.map((rankedMatch) => rankedMatch.item)).toEqual(["akira-movie", "akira-tv"]);
	});

	it("matches on any of a result's titles, including synonyms", () => {
		const [bestMatch] = rankMatches("Mushishi", "tv", [{ item: "mushishi", titles: ["Mushi-Shi", "蟲師", "Mushishi"], format: "TV" }]);
		expect(bestMatch.titleSimilarity).toBe(1);
		expect(bestMatch.closestTitle).toBe("Mushishi");
	});

	it("keeps AniList's order for equal scores", () => {
		const rankedMatches = rankMatches("Hunter x Hunter", "tv", [
			{ item: "2011", titles: ["Hunter x Hunter"], format: "TV" },
			{ item: "1999", titles: ["Hunter x Hunter"], format: "TV" },
		]);
		expect(rankedMatches.map((rankedMatch) => rankedMatch.item)).toEqual(["2011", "1999"]);
	});
});

describe("confidentMatch", () => {
	it("returns the best match only when its title is similar enough", () => {
		const closeMatches = rankMatches("Akira", "film", [{ item: "akira", titles: ["Akira"], format: "MOVIE" }]);
		const distantMatches = rankMatches("Monogatari", "tv", [{ item: "bakemonogatari", titles: ["Bakemonogatari"], format: "TV" }]);

		expect(confidentMatch(closeMatches)?.item).toBe("akira");
		expect(confidentMatch(distantMatches)).toBeNull();
		expect(confidentMatch([])).toBeNull();
	});
});

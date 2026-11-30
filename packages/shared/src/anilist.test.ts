import { describe, expect, it } from "vitest";
import { mediaTypeForAnilistFormat, toEntrySource } from "./anilist.ts";
import type { SourceCandidate } from "./api.ts";

describe("mediaTypeForAnilistFormat", () => {
	it("finds the media type each AniList format belongs to", () => {
		expect(mediaTypeForAnilistFormat("TV_SHORT")).toBe("tv");
		expect(mediaTypeForAnilistFormat("MOVIE")).toBe("film");
		expect(mediaTypeForAnilistFormat("ONA")).toBe("ova");
		expect(mediaTypeForAnilistFormat("MUSIC")).toBe("special");
	});

	it("gives null for no format or one it doesn't know", () => {
		expect(mediaTypeForAnilistFormat(null)).toBeNull();
		expect(mediaTypeForAnilistFormat("NOVEL")).toBeNull();
	});
});

describe("toEntrySource", () => {
	it("drops only the format badge", () => {
		const candidate: SourceCandidate = {
			provider: "anilist",
			externalId: "1",
			fetchedAt: 1,
			englishTitle: "Title",
			japaneseTitle: "",
			synopsis: "",
			studios: [],
			genres: [],
			coverUrl: null,
			totalEpisodes: 12,
			communityRating: null,
			airedFrom: null,
			airedTo: null,
			episodeDuration: 24,
			relations: [{ externalId: "2", relationType: "SEQUEL" }],
			format: "TV",
		};
		const { format: _format, ...expectedSource } = candidate;
		expect(toEntrySource(candidate)).toEqual(expectedSource);
	});
});

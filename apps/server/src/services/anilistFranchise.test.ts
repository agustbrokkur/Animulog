import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SourceCandidate } from "@animulog/shared";
import { findFranchiseOnAnilist } from "./anilistFranchise.ts";
import { fetchAnilistByIds } from "./anilist.ts";

vi.mock("./anilist.ts", () => ({ ANILIST_IDS_PER_REQUEST: 50, fetchAnilistByIds: vi.fn() }));

/** A pretend AniList: each anime's links, as `[relationType, linked id]`. */
const anilistLinks: Record<string, [string, string][]> = {
	"1": [
		["SEQUEL", "2"],
		["CHARACTER", "90"],
	],
	"2": [
		["PREQUEL", "1"],
		["SEQUEL", "3"],
		["SIDE_STORY", "20"],
	],
	"3": [
		["PREQUEL", "2"],
		["SEQUEL", "4"],
	],
	"4": [
		["PREQUEL", "3"],
		["SEQUEL", "5"],
	],
	"5": [["PREQUEL", "4"]],
	"20": [["PARENT", "2"]],
};

const candidateFor = (anilistId: string): SourceCandidate =>
	({
		externalId: anilistId,
		englishTitle: `Anime ${anilistId}`,
		relations: (anilistLinks[anilistId] ?? []).map(([relationType, externalId]) => ({ relationType, externalId })),
	}) as SourceCandidate;

describe("findFranchiseOnAnilist", () => {
	beforeEach(() => {
		vi.mocked(fetchAnilistByIds).mockReset();
		vi.mocked(fetchAnilistByIds).mockImplementation(async (anilistIds: string[]) => new Map(anilistIds.map((anilistId) => [anilistId, candidateFor(anilistId)])));
	});

	it("follows franchise links up to three steps out, nearest first, leaving out character links and the franchise's own anime", async () => {
		const finds = await findFranchiseOnAnilist(["1", "2"]);
		expect(finds.map((find) => [find.candidate.externalId, find.relationType, find.linkedFromAnilistId, find.step])).toEqual([
			["3", "SEQUEL", "2", 1],
			["20", "SIDE_STORY", "2", 1],
			["4", "SEQUEL", "3", 2],
			["5", "SEQUEL", "4", 3],
		]);
	});

	it("looks each anime up once", async () => {
		await findFranchiseOnAnilist(["1"]);
		const lookedUpIds = vi.mocked(fetchAnilistByIds).mock.calls.flatMap(([anilistIds]) => anilistIds);
		expect(new Set(lookedUpIds).size).toBe(lookedUpIds.length);
	});
});

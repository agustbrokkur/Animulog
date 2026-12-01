// The batch source-fetch job against a temporary data folder, with AniList's responses faked.
import fs from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, type Entry, type EntrySource } from "@animulog/shared";
import { makeAnilistSource, makeEntry } from "../testUtils/entryFixtures.ts";
import { makeLibrary, readLibraryFile, writeLibraryFile } from "../testUtils/testDatabase.ts";
import { writeSettings } from "../utils/fileUtils.ts";
import { DATA_FILE } from "../utils/paths.ts";
import { getJob, startBatchJob } from "./sourceJobs.ts";

vi.mock("../utils/paths.ts", async () => (await import("../testUtils/testDatabase.ts")).createTestDatabasePaths());

type FakeRelationEdge = { relationType: string; id: number; type: "ANIME" | "MANGA" };
type FakeMedia = { id: number; english: string | null; romaji: string; synonyms?: string[]; format: string; duration?: number | null; relationEdges?: FakeRelationEdge[] };

/** AniList's response shape for one anime, with only what matters here filled in. */
const toAniListMedia = ({ id, english, romaji, synonyms = [], format, duration = null, relationEdges = [] }: FakeMedia) => ({
	id,
	title: { english, romaji, native: null },
	synonyms,
	format,
	episodes: 12,
	coverImage: null,
	studios: { nodes: [] },
	genres: [],
	averageScore: 80,
	startDate: null,
	endDate: null,
	description: `Synopsis of ${romaji}`,
	duration,
	relations: { edges: relationEdges.map((edge) => ({ relationType: edge.relationType, node: { id: edge.id, type: edge.type } })) },
});

/** The requests the job sent, so tests can check which kind it used. */
let sentRequests: { search?: string; ids?: number[] }[] = [];

const fakeAniList = ({ searchResults = {}, mediaById = {} }: { searchResults?: Record<string, FakeMedia[]>; mediaById?: Record<number, FakeMedia> }) => {
	vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
		const { variables } = JSON.parse(String(init.body)) as { variables: { search?: string; ids?: number[] } };
		sentRequests.push(variables);
		const media = variables.ids ? variables.ids.flatMap((id) => (mediaById[id] ? [mediaById[id]] : [])) : (searchResults[variables.search ?? ""] ?? []);
		return new Response(JSON.stringify({ data: { Page: { media: media.map(toAniListMedia) } } }), {
			status: 200,
			// Plenty left, so the client doesn't back off
			headers: { "Content-Type": "application/json", "x-ratelimit-remaining": "90" },
		});
	});
};

const anilistSource = (externalId: string, englishTitle: string): EntrySource => makeAnilistSource(externalId, { englishTitle });

const runJobToEnd = async (mode: "all" | "missing", entries: Entry[]) => {
	const startedJob = startBatchJob(mode, entries.map((entry) => entry.id));
	await vi.waitFor(() => expect(getJob(startedJob.id)?.jobStatus).not.toBe("running"), { timeout: 5000 });
	const finishedJob = getJob(startedJob.id)!;
	const storedEntries = readLibraryFile(DATA_FILE).entries;
	return { finishedJob, storedEntries, logFor: (entry: Entry) => finishedJob.log.find((logEntry) => logEntry.entryId === entry.id) };
};

beforeEach(() => {
	sentRequests = [];
	fs.rmSync(DATA_FILE, { force: true });
	// A very high rate so the shared throttle doesn't slow the tests down
	writeSettings({ ...DEFAULT_SETTINGS, anilistRequestsPerMinute: 60000 });
	vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("Fetch All (B4)", () => {
	it("refreshes entries already matched to AniList by their id, never by searching again", async () => {
		// The user picked id 107 by hand; its title would search to something else
		const handPickedEntry = makeEntry({ title: "Jing", source: anilistSource("107", "Old title") });
		writeLibraryFile(DATA_FILE, makeLibrary([handPickedEntry]));
		fakeAniList({
			mediaById: { 107: { id: 107, english: "Jing: King of Bandits", romaji: "Ou Dorobou Jing", format: "TV" } },
			searchResults: { Jing: [{ id: 999, english: "Some Other Jing", romaji: "Jing", format: "TV" }] },
		});

		const { storedEntries, logFor } = await runJobToEnd("all", [handPickedEntry]);

		expect(sentRequests).toEqual([{ ids: [107] }]);
		expect(storedEntries[handPickedEntry.id].source).toMatchObject({ externalId: "107", englishTitle: "Jing: King of Bandits", synopsis: "Synopsis of Ou Dorobou Jing" });
		expect(logFor(handPickedEntry)?.outcome).toBe("updated");
	});

	it("sets the media type from AniList's format, keeping it when the format is one we don't know", async () => {
		const savedAsTv = makeEntry({ mediaType: "tv", source: anilistSource("61", "Really a film") });
		const unknownFormat = makeEntry({ mediaType: "ova", source: anilistSource("62", "Odd one") });
		writeLibraryFile(DATA_FILE, makeLibrary([savedAsTv, unknownFormat]));
		fakeAniList({
			mediaById: {
				61: { id: 61, english: "Really a film", romaji: "Really a film", format: "MOVIE" },
				62: { id: 62, english: "Odd one", romaji: "Odd one", format: "SOMETHING_NEW" },
			},
		});

		const { storedEntries } = await runJobToEnd("all", [savedAsTv, unknownFormat]);

		expect(storedEntries[savedAsTv.id]).toMatchObject({ mediaType: "film", source: { format: "MOVIE" } });
		expect(storedEntries[unknownFormat.id].mediaType).toBe("ova");
	});

	it("asks for up to 50 matched entries in one request", async () => {
		const matchedEntries = Array.from({ length: 51 }, (_unused, index) => makeEntry({ source: anilistSource(String(index + 1), `Show ${index + 1}`) }));
		writeLibraryFile(DATA_FILE, makeLibrary(matchedEntries));
		fakeAniList({ mediaById: Object.fromEntries(matchedEntries.map((_entry, index) => [index + 1, { id: index + 1, english: null, romaji: `Show ${index + 1}`, format: "TV" }])) });

		const { finishedJob } = await runJobToEnd("all", matchedEntries);

		expect(sentRequests.map((sentRequest) => sentRequest.ids?.length)).toEqual([50, 1]);
		expect(finishedJob.updated).toBe(51);
	});

	it("saves the episode length and AniList's links to other anime, and relates the entries it links (F1, F5)", async () => {
		const firstSeason = makeEntry({ source: anilistSource("10", "Season 1") });
		const secondSeason = makeEntry({ source: anilistSource("20", "Season 2") });
		writeLibraryFile(DATA_FILE, makeLibrary([firstSeason, secondSeason]));
		fakeAniList({
			mediaById: {
				10: { id: 10, english: "Season 1", romaji: "Season 1", format: "TV", duration: 24, relationEdges: [{ relationType: "SEQUEL", id: 20, type: "ANIME" }, { relationType: "ADAPTATION", id: 999, type: "MANGA" }] },
				20: { id: 20, english: "Season 2", romaji: "Season 2", format: "TV", duration: 23, relationEdges: [{ relationType: "PREQUEL", id: 10, type: "ANIME" }] },
			},
		});

		const { storedEntries } = await runJobToEnd("all", [firstSeason, secondSeason]);

		expect(storedEntries[firstSeason.id].source).toMatchObject({ episodeDuration: 24, relations: [{ externalId: "20", relationType: "SEQUEL" }] });
		// Both seasons list the same link from their own side, and it's stored once
		expect(readLibraryFile(DATA_FILE).relations).toEqual([{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" }]);
	});

	it("skips, rather than clears, an entry whose AniList id is no longer listed", async () => {
		const orphanedEntry = makeEntry({ source: anilistSource("4040", "Gone") });
		writeLibraryFile(DATA_FILE, makeLibrary([orphanedEntry]));
		fakeAniList({});

		const { storedEntries, logFor } = await runJobToEnd("all", [orphanedEntry]);

		expect(logFor(orphanedEntry)).toMatchObject({ outcome: "skipped", message: "AniList no longer lists id 4040" });
		expect(storedEntries[orphanedEntry.id].source?.englishTitle).toBe("Gone");
	});
});

describe("Fetch missing: title search (B4)", () => {
	it("saves a clear match, preferring the format that fits the entry", async () => {
		const filmEntry = makeEntry({ title: "Akira", mediaType: "film" });
		writeLibraryFile(DATA_FILE, makeLibrary([filmEntry]));
		fakeAniList({
			searchResults: {
				Akira: [
					{ id: 1, english: "Akira", romaji: "Akira", format: "TV" },
					{ id: 47, english: "Akira", romaji: "Akira", format: "MOVIE" },
				],
			},
		});

		const { storedEntries } = await runJobToEnd("missing", [filmEntry]);

		expect(storedEntries[filmEntry.id].source?.externalId).toBe("47");
	});

	it("doesn't save a guess: a low-confidence result is skipped with the closest title in the log", async () => {
		const unmatchedEntry = makeEntry({ title: "Monogatari" });
		writeLibraryFile(DATA_FILE, makeLibrary([unmatchedEntry]));
		fakeAniList({ searchResults: { Monogatari: [{ id: 5081, english: null, romaji: "Bakemonogatari", format: "TV" }] } });

		const { storedEntries, logFor } = await runJobToEnd("missing", [unmatchedEntry]);

		expect(storedEntries[unmatchedEntry.id].source).toBeNull();
		expect(logFor(unmatchedEntry)?.outcome).toBe("skipped");
		expect(logFor(unmatchedEntry)?.message).toMatch(/^Low confidence — closest was "Bakemonogatari" \(\d+% similar\)\. Pick a match manually\.$/);
	});

	it("matches on AniList's alternative titles too", async () => {
		const englishTitledEntry = makeEntry({ title: "Attack on Titan" });
		writeLibraryFile(DATA_FILE, makeLibrary([englishTitledEntry]));
		fakeAniList({ searchResults: { "Attack on Titan": [{ id: 16498, english: null, romaji: "Shingeki no Kyojin", synonyms: ["Attack on Titan", "AoT"], format: "TV" }] } });

		const { storedEntries } = await runJobToEnd("missing", [englishTitledEntry]);

		expect(storedEntries[englishTitledEntry.id].source?.externalId).toBe("16498");
	});
});

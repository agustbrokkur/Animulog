import { describe, expect, it } from "vitest";
import type { Status } from "./constants.ts";
import type { Entry } from "./entry.ts";
import { asEntryId, asFranchiseId, type EntryId } from "./ids.ts";
import type { Animu, Relation } from "./library.ts";
import { franchiseDisplayOrder, franchiseSuggestions, franchiseWatchOrder, nextUpEntryIds, relationForRole, relationLabel, sharedTitleStart } from "./relations.ts";

type EntryOptions = { title?: string; airedFrom?: number | null; status?: Status };

const makeEntry = (rawId: string, { title = rawId, airedFrom = null, status = "backlog" }: EntryOptions = {}): Entry => ({
	id: asEntryId(rawId),
	mediaType: "tv",
	title,
	status,
	favorite: false,
	note: null,
	score: null,
	progress: null,
	coverOverride: null,
	totalEpisodesOverride: null,
	tags: [],
	source:
		airedFrom === null
			? null
			: {
					provider: "anilist",
					externalId: rawId,
					fetchedAt: 1,
					englishTitle: title,
					japaneseTitle: "",
					synopsis: "",
					studios: [],
					genres: [],
					coverUrl: null,
					totalEpisodes: null,
					communityRating: null,
					airedFrom,
					airedTo: null,
				},
	timestamps: { added: 1, updated: 1, firstStarted: null, lastStarted: null, firstFinished: null, lastFinished: null, finishedCount: 0, lastDropped: null },
});

const makeLibrary = (entries: Entry[], relations: Relation[] = [], overrides: Partial<Animu> = {}): Animu => ({
	entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
	sections: {},
	franchises: {},
	relations,
	dismissedRelations: [],
	dismissedFranchiseSuggestions: [],
	...overrides,
});

const sequel = (fromRawId: string, toRawId: string): Relation => ({ from: asEntryId(fromRawId), to: asEntryId(toRawId), kind: "sequel" });
const ids = (...rawIds: string[]): EntryId[] => rawIds.map(asEntryId);

describe("relation labels and roles", () => {
	it("reads a relation from each end", () => {
		expect(relationLabel("sequel", false)).toBe("Sequel");
		expect(relationLabel("sequel", true)).toBe("Prequel");
		expect(relationLabel("adaptation", true)).toBe("Source");
		expect(relationLabel("alternative", true)).toBe("Alternative version");
	});

	it("makes the picked entry the chosen role", () => {
		const [current, picked] = ids("ent_CURRENT", "ent_PICKED");
		expect(relationForRole(current, { kind: "sequel", inverse: false }, picked)).toEqual({ from: current, to: picked, kind: "sequel" });
		expect(relationForRole(current, { kind: "sequel", inverse: true }, picked)).toEqual({ from: picked, to: current, kind: "sequel" });
	});
});

describe("franchiseWatchOrder", () => {
	it("puts every sequel after what it follows, even when it aired earlier", () => {
		const library = makeLibrary([makeEntry("ent_S1", { airedFrom: 300 }), makeEntry("ent_S2", { airedFrom: 100 })], [sequel("ent_S1", "ent_S2")]);
		expect(franchiseWatchOrder(ids("ent_S2", "ent_S1"), library)).toEqual(ids("ent_S1", "ent_S2"));
	});

	it("places entries outside the sequel chain by air date, and ones with no air date last", () => {
		const library = makeLibrary(
			[makeEntry("ent_S1", { airedFrom: 100 }), makeEntry("ent_S2", { airedFrom: 300 }), makeEntry("ent_FILM", { airedFrom: 200 }), makeEntry("ent_UNDATED")],
			[sequel("ent_S1", "ent_S2")],
		);
		expect(franchiseWatchOrder(ids("ent_UNDATED", "ent_S2", "ent_FILM", "ent_S1"), library)).toEqual(ids("ent_S1", "ent_FILM", "ent_S2", "ent_UNDATED"));
	});

	it("ignores sequels outside the franchise and breaks a loop of sequels", () => {
		const library = makeLibrary(
			[makeEntry("ent_A", { airedFrom: 200 }), makeEntry("ent_B", { airedFrom: 100 }), makeEntry("ent_OUTSIDE", { airedFrom: 50 })],
			[sequel("ent_A", "ent_B"), sequel("ent_B", "ent_A"), sequel("ent_OUTSIDE", "ent_A")],
		);
		expect(franchiseWatchOrder(ids("ent_A", "ent_B"), library)).toEqual(ids("ent_B", "ent_A"));
	});

	it("keeps a hand-set order, and drops deleted entries from either order", () => {
		const library = makeLibrary([makeEntry("ent_S1", { airedFrom: 100 }), makeEntry("ent_S2", { airedFrom: 200 })], [sequel("ent_S1", "ent_S2")]);
		const franchise = { id: asFranchiseId("fr_X"), title: "X", coverUrl: null, entryIds: ids("ent_S2", "ent_GONE", "ent_S1") };
		expect(franchiseDisplayOrder(franchise, library)).toEqual(ids("ent_S1", "ent_S2"));
		expect(franchiseDisplayOrder({ ...franchise, customOrder: true }, library)).toEqual(ids("ent_S2", "ent_S1"));
	});
});

describe("nextUpEntryIds", () => {
	it("follows the sequels past watched ones", () => {
		const library = makeLibrary(
			[makeEntry("ent_S1", { status: "watched" }), makeEntry("ent_S2", { status: "watched" }), makeEntry("ent_S3", { status: "on_hold" }), makeEntry("ent_S4")],
			[sequel("ent_S1", "ent_S2"), sequel("ent_S2", "ent_S3"), sequel("ent_S3", "ent_S4")],
		);
		expect(nextUpEntryIds(asEntryId("ent_S1"), library)).toEqual(ids("ent_S3"));
	});

	it("offers each branch of the chain, earliest-aired first, and nothing at the end", () => {
		const library = makeLibrary(
			[makeEntry("ent_S1"), makeEntry("ent_LATER", { airedFrom: 200 }), makeEntry("ent_SOONER", { airedFrom: 100 })],
			[sequel("ent_S1", "ent_LATER"), sequel("ent_S1", "ent_SOONER")],
		);
		expect(nextUpEntryIds(asEntryId("ent_S1"), library)).toEqual(ids("ent_SOONER", "ent_LATER"));
		expect(nextUpEntryIds(asEntryId("ent_SOONER"), library)).toEqual([]);
	});

	it("offers a branch's next entry once what it follows is watched", () => {
		const entries = [makeEntry("ent_ROOT"), makeEntry("ent_A1", { airedFrom: 100 }), makeEntry("ent_A2", { airedFrom: 300 }), makeEntry("ent_B1", { airedFrom: 200 })];
		const relations = [sequel("ent_ROOT", "ent_A1"), sequel("ent_A1", "ent_A2"), sequel("ent_ROOT", "ent_B1")];
		expect(nextUpEntryIds(asEntryId("ent_ROOT"), makeLibrary(entries, relations))).toEqual(ids("ent_A1", "ent_B1"));

		const firstWatched = entries.map((entry) => (entry.id === "ent_A1" ? { ...entry, status: "watched" as const } : entry));
		expect(nextUpEntryIds(asEntryId("ent_ROOT"), makeLibrary(firstWatched, relations))).toEqual(ids("ent_B1", "ent_A2"));
	});

	it("doesn't offer an entry that follows the main pick", () => {
		// Z's sequels are Daima and Super, but Daima is Super's prequel, so only Daima is offered though it aired later
		const library = makeLibrary(
			[makeEntry("ent_Z", { status: "watched" }), makeEntry("ent_SUPER", { airedFrom: 100 }), makeEntry("ent_DAIMA", { airedFrom: 200 })],
			[sequel("ent_Z", "ent_SUPER"), sequel("ent_Z", "ent_DAIMA"), sequel("ent_DAIMA", "ent_SUPER")],
		);
		expect(nextUpEntryIds(asEntryId("ent_Z"), library)).toEqual(ids("ent_DAIMA"));
	});

	it("handles loops of sequels", () => {
		const watchedLoop = makeLibrary([makeEntry("ent_A", { status: "watched" }), makeEntry("ent_B", { status: "watched" })], [sequel("ent_A", "ent_B"), sequel("ent_B", "ent_A")]);
		expect(nextUpEntryIds(asEntryId("ent_A"), watchedLoop)).toEqual([]);

		const unwatchedLoop = makeLibrary(
			[makeEntry("ent_START"), makeEntry("ent_A", { airedFrom: 100 }), makeEntry("ent_B", { airedFrom: 200 })],
			[sequel("ent_START", "ent_A"), sequel("ent_A", "ent_B"), sequel("ent_B", "ent_A")],
		);
		expect(nextUpEntryIds(asEntryId("ent_START"), unwatchedLoop)).toEqual(ids("ent_A"));
	});
});

describe("sharedTitleStart", () => {
	it("finds the words every title starts with", () => {
		expect(sharedTitleStart(["Dragon Ball", "Dragon Ball Z", "Dragon Ball Super"])).toBe("Dragon Ball");
		expect(sharedTitleStart(["Re:Zero - Starting Life", "Re:Zero Season 2"])).toBe("Re:Zero");
		expect(sharedTitleStart(["Attack on Titan: Final Season", "Attack on Titan: Junior High"])).toBe("Attack on Titan");
	});

	it("matches words whatever their case or trailing punctuation, and doesn't end on a joining word", () => {
		expect(sharedTitleStart(["Hajime no Ippo: Rising", "Hajime no ippo"])).toBe("Hajime no Ippo");
		expect(sharedTitleStart(["Tales of Zestiria", "Tales of Vesperia"])).toBe("Tales");
	});

	it("is null when only a generic word is shared", () => {
		expect(sharedTitleStart(["The Garden of Words", "The Wind Rises"])).toBeNull();
		expect(sharedTitleStart(["Bakemonogatari", "Nisemonogatari"])).toBeNull();
	});
});

describe("franchiseSuggestions", () => {
	const seriesEntries = [makeEntry("ent_DB", { title: "Dragon Ball", airedFrom: 100 }), makeEntry("ent_DBZ", { title: "Dragon Ball Z", airedFrom: 200 })];

	it("suggests related entries as a new franchise, titled from their shared words, in watch order", () => {
		const library = makeLibrary(seriesEntries, [sequel("ent_DB", "ent_DBZ")]);
		expect(franchiseSuggestions(library)).toEqual([{ key: "ent_DB,ent_DBZ", entryIds: ids("ent_DB", "ent_DBZ"), franchiseId: null, title: "Dragon Ball" }]);
	});

	it("doesn't group entries that are only loosely related", () => {
		const library = makeLibrary(seriesEntries, [{ from: asEntryId("ent_DB"), to: asEntryId("ent_DBZ"), kind: "related" }]);
		expect(franchiseSuggestions(library)).toEqual([]);
	});

	it("suggests adding the rest to the one franchise some of them are in, and skips groups split over two", () => {
		const franchiseId = asFranchiseId("fr_DB");
		const otherFranchiseId = asFranchiseId("fr_OTHER");
		const entries = [...seriesEntries, makeEntry("ent_SUPER", { title: "Dragon Ball Super", airedFrom: 300 })];
		const relations = [sequel("ent_DB", "ent_DBZ"), sequel("ent_DBZ", "ent_SUPER")];

		const oneFranchise = makeLibrary(entries, relations, { franchises: { [franchiseId]: { id: franchiseId, title: "DB", coverUrl: null, entryIds: ids("ent_DB") } } });
		expect(franchiseSuggestions(oneFranchise)).toEqual([{ key: "ent_DBZ,ent_SUPER", entryIds: ids("ent_DBZ", "ent_SUPER"), franchiseId, title: "DB" }]);

		const twoFranchises = makeLibrary(entries, relations, {
			franchises: {
				[franchiseId]: { id: franchiseId, title: "DB", coverUrl: null, entryIds: ids("ent_DB") },
				[otherFranchiseId]: { id: otherFranchiseId, title: "Other", coverUrl: null, entryIds: ids("ent_SUPER") },
			},
		});
		expect(franchiseSuggestions(twoFranchises)).toEqual([]);
	});

	it("hides a dismissed suggestion until its group gains an entry", () => {
		const dismissed = makeLibrary(seriesEntries, [sequel("ent_DB", "ent_DBZ")], { dismissedFranchiseSuggestions: [ids("ent_DB", "ent_DBZ")] });
		expect(franchiseSuggestions(dismissed)).toEqual([]);

		const grown = makeLibrary([...seriesEntries, makeEntry("ent_GT", { airedFrom: 300 })], [sequel("ent_DB", "ent_DBZ"), sequel("ent_DBZ", "ent_GT")], {
			dismissedFranchiseSuggestions: [ids("ent_DB", "ent_DBZ")],
		});
		expect(franchiseSuggestions(grown).map((suggestion) => suggestion.entryIds)).toEqual([ids("ent_DB", "ent_DBZ", "ent_GT")]);
	});
});

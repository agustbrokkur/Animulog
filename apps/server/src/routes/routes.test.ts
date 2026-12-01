// The API over real HTTP, against a throwaway data folder.
import fs from "node:fs";
import path from "node:path";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type Animu, asEntryId, asFranchiseId, asSectionId, type BackupInfo, DEFAULT_SETTINGS, EMPTY_FILTERS, type ManualSection, UNSORTED_SECTION_ID } from "@animulog/shared";
import { makeAnilistSource, makeEntry } from "../testUtils/entryFixtures.ts";
import { makeLibrary, readLibraryFile, writeLibraryFile } from "../testUtils/testDatabase.ts";
import { BACKUP_DIR, DATA_FILE, SETTINGS_FILE } from "../utils/paths.ts";
import { routes } from "./index.ts";

vi.mock("../utils/paths.ts", async () => (await import("../testUtils/testDatabase.ts")).createTestDatabasePaths());

let server: Server;
let apiRoot: string;
let apiUrl: string;

beforeAll(async () => {
	const app = express();
	app.use(express.json());
	app.use("/api", routes);
	server = app.listen(0);
	await once(server, "listening");
	apiRoot = `http://localhost:${(server.address() as AddressInfo).port}/api`;
	apiUrl = `${apiRoot}/animu`;
});

afterAll(() => {
	server.close();
});

/** Sends a request to the test server. `ResponseBody` is the shape the test expects back; it isn't checked. */
const sendRequest = async <ResponseBody = unknown,>(method: string, path: string, body?: unknown): Promise<{ status: number; body: ResponseBody }> => {
	const response = await fetch(`${apiUrl}${path}`, {
		method,
		headers: body === undefined ? undefined : { "Content-Type": "application/json" },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const contentType = response.headers.get("content-type") ?? "";
	const responseBody = contentType.includes("json") ? await response.json() : await response.text();
	return { status: response.status, body: responseBody as ResponseBody };
};

const manualSection = (id: string, label: string, entryIds: string[], order = 1): ManualSection => ({
	id: asSectionId(id),
	label,
	description: null,
	group: "backlog",
	system: false,
	order,
	kind: "manual",
	entryIds: entryIds.map(asEntryId),
});

const storedLibrary = (): Animu => readLibraryFile(DATA_FILE);

beforeEach(() => {
	fs.rmSync(DATA_FILE, { force: true });
});

describe("server errors (B14)", () => {
	it("send only the route's own message, not the internal error text", async () => {
		const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		fs.writeFileSync(DATA_FILE, "{ this is not valid JSON");

		const response = await sendRequest<{ message: string }>("GET", "/entries");

		expect(response.status).toBe(500);
		expect(response.body).toEqual({ message: "Error fetching entries" });
		expect(consoleErrorSpy).toHaveBeenCalled();
		consoleErrorSpy.mockRestore();
	});
});

describe("franchises", () => {
	it("moving an entry to a new franchise leaves the old franchise and its other members intact (D1)", async () => {
		const entryA = makeEntry({ title: "A" });
		const entryB = makeEntry({ title: "B" });
		writeLibraryFile(DATA_FILE, makeLibrary([entryA, entryB]));

		await sendRequest("PUT", `/entries/${entryA.id}/franchise`, { title: "X" });
		await sendRequest("PUT", `/entries/${entryB.id}/franchise`, { title: "X" });
		await sendRequest("PUT", `/entries/${entryA.id}/franchise`, { title: "Y" });

		const franchisesByTitle = Object.fromEntries(Object.values(storedLibrary().franchises).map((franchise) => [franchise.title, franchise.entryIds]));
		expect(franchisesByTitle).toEqual({ X: [entryB.id], Y: [entryA.id] });
	});

	it("creates a franchise with its entries in one request, taking them out of their old franchise (F1)", async () => {
		const movedEntry = makeEntry();
		const newEntry = makeEntry();
		const oldFranchiseId = asFranchiseId("fr_OLD");
		const library = makeLibrary([movedEntry, newEntry]);
		library.franchises = { [oldFranchiseId]: { id: oldFranchiseId, title: "Old", coverUrl: null, entryIds: [movedEntry.id] } };
		writeLibraryFile(DATA_FILE, library);

		const response = await sendRequest<{ id: string }>("POST", "/franchises", { title: " Series ", entryIds: [newEntry.id, movedEntry.id] });

		expect(response.status).toBe(201);
		expect(storedLibrary().franchises).toEqual({
			[response.body.id]: { id: response.body.id, title: "Series", coverUrl: null, entryIds: [newEntry.id, movedEntry.id], customOrder: false },
		});
	});

	it("refuses a duplicate title, unknown entries and an empty franchise", async () => {
		const entry = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([entry]));
		await sendRequest("POST", "/franchises", { title: "Series", entryIds: [entry.id] });

		expect((await sendRequest("POST", "/franchises", { title: "series", entryIds: [entry.id] })).status).toBe(400);
		expect((await sendRequest("POST", "/franchises", { title: "Other", entryIds: ["ent_MISSING"] })).status).toBe(400);
		expect((await sendRequest("POST", "/franchises", { title: "Other", entryIds: [] })).status).toBe(400);
	});

	it("adds entries, turns on the custom order when reordered by hand, and resets it", async () => {
		const firstEntry = makeEntry();
		const secondEntry = makeEntry();
		const franchiseId = asFranchiseId("fr_SERIES");
		const library = makeLibrary([firstEntry, secondEntry]);
		library.franchises = { [franchiseId]: { id: franchiseId, title: "Series", coverUrl: null, entryIds: [firstEntry.id], customOrder: false } };
		writeLibraryFile(DATA_FILE, library);

		await sendRequest("POST", `/franchises/${franchiseId}/entries`, { entryIds: [secondEntry.id, firstEntry.id] });
		expect(storedLibrary().franchises[franchiseId]).toMatchObject({ entryIds: [firstEntry.id, secondEntry.id], customOrder: false });

		await sendRequest("PUT", `/franchises/${franchiseId}/entries`, { entryIds: [secondEntry.id, firstEntry.id] });
		expect(storedLibrary().franchises[franchiseId]).toMatchObject({ entryIds: [secondEntry.id, firstEntry.id], customOrder: true });

		await sendRequest("POST", `/franchises/${franchiseId}/reset-order`);
		expect(storedLibrary().franchises[franchiseId].customOrder).toBe(false);
	});

	it("remembers a dismissed suggestion", async () => {
		const firstEntry = makeEntry();
		const secondEntry = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([firstEntry, secondEntry]));

		const response = await sendRequest("POST", "/franchises/suggestions/dismiss", { entryIds: [secondEntry.id, firstEntry.id, firstEntry.id] });

		expect(response.status).toBe(200);
		expect(storedLibrary().dismissedFranchiseSuggestions).toEqual([[firstEntry.id, secondEntry.id]]);
	});
});

describe("relations (F1)", () => {
	it("adds a relation by hand, replacing the pair's old one", async () => {
		const firstEntry = makeEntry();
		const secondEntry = makeEntry();
		const library = makeLibrary([firstEntry, secondEntry]);
		library.relations = [{ from: firstEntry.id, to: secondEntry.id, kind: "related" }];
		writeLibraryFile(DATA_FILE, library);

		const response = await sendRequest("POST", "/relations", { from: secondEntry.id, to: firstEntry.id, kind: "sequel" });

		expect(response.status).toBe(201);
		expect(storedLibrary().relations).toEqual([{ from: secondEntry.id, to: firstEntry.id, kind: "sequel" }]);
	});

	it("refuses a relation to itself, an unknown kind and an unknown entry", async () => {
		const entry = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([entry]));

		expect((await sendRequest("POST", "/relations", { from: entry.id, to: entry.id, kind: "sequel" })).status).toBe(400);
		expect((await sendRequest("POST", "/relations", { from: entry.id, to: "ent_MISSING", kind: "sequel" })).status).toBe(400);
		expect((await sendRequest("POST", "/relations", { from: entry.id, to: "ent_MISSING", kind: "prequel" })).status).toBe(400);
	});

	it("a removed relation isn't added back by AniList, until it's added by hand", async () => {
		const firstSeason = makeEntry({ source: makeAnilistSource("10", { relations: [{ externalId: "20", relationType: "SEQUEL" }] }) });
		const secondSeason = makeEntry({ source: makeAnilistSource("20") });
		const library = makeLibrary([firstSeason, secondSeason]);
		library.relations = [{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" }];
		writeLibraryFile(DATA_FILE, library);

		const removeResponse = await sendRequest("DELETE", "/relations", { from: secondSeason.id, to: firstSeason.id });
		expect(removeResponse.status).toBe(200);
		expect(storedLibrary().relations).toEqual([]);
		expect(storedLibrary().dismissedRelations).toEqual([{ from: secondSeason.id, to: firstSeason.id }]);

		await sendRequest("PUT", `/entries/${secondSeason.id}/source`, makeAnilistSource("20"));
		expect(storedLibrary().relations).toEqual([]);

		await sendRequest("POST", "/relations", { from: firstSeason.id, to: secondSeason.id, kind: "sequel" });
		expect(storedLibrary().dismissedRelations).toEqual([]);
	});

	it("removing a relation that doesn't exist is a 404", async () => {
		const firstEntry = makeEntry();
		const secondEntry = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([firstEntry, secondEntry]));

		expect((await sendRequest("DELETE", "/relations", { from: firstEntry.id, to: secondEntry.id })).status).toBe(404);
	});
});

describe("sections", () => {
	it("refuses to delete a system section but allows renaming it (C2)", async () => {
		const unsectionedEntry = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([unsectionedEntry]));

		expect((await sendRequest("DELETE", `/sections/${UNSORTED_SECTION_ID}`)).status).toBe(400);
		expect((await sendRequest("PUT", `/sections/${UNSORTED_SECTION_ID}`, { label: "Inbox", description: null, group: "other" })).status).toBe(200);

		const displayedLibrary = (await sendRequest<Animu>("GET", "")).body;
		expect(displayedLibrary.sections[UNSORTED_SECTION_ID]).toMatchObject({ label: "Inbox", entryIds: [unsectionedEntry.id] });
	});

	it("ignores a system flag sent when creating a section", async () => {
		writeLibraryFile(DATA_FILE, makeLibrary());
		const { body } = await sendRequest<{ id: string }>("POST", "/sections", { label: "Mine", description: null, group: "other", kind: "manual", system: true });
		expect(storedLibrary().sections[asSectionId(body.id)].system).toBe(false);
	});
});

describe("smart sections (F6)", () => {
	const filmsRule = { filter: { ...EMPTY_FILTERS, mediaTypes: ["film"] }, sort: { key: "score", direction: "desc" } };

	it("creates a smart section with its rule and changes the rule later", async () => {
		writeLibraryFile(DATA_FILE, makeLibrary());
		const { status, body } = await sendRequest<{ id: string }>("POST", "/sections", { label: "Films", description: null, group: "other", kind: "smart", ...filmsRule });
		expect(status).toBe(201);
		expect(storedLibrary().sections[asSectionId(body.id)]).toMatchObject({ kind: "smart", ...filmsRule });

		const watchedFilmsRule = { filter: { ...filmsRule.filter, statuses: ["watched"] }, sort: { key: "title", direction: "asc" } };
		expect((await sendRequest("PUT", `/sections/${body.id}`, { label: "Watched films", description: null, group: "watched", ...watchedFilmsRule })).status).toBe(200);
		expect(storedLibrary().sections[asSectionId(body.id)]).toMatchObject({ label: "Watched films", group: "watched", ...watchedFilmsRule });
	});

	it("rejects a bad rule, custom order, and a rule on a manual section", async () => {
		const library = makeLibrary();
		library.sections[asSectionId("sec_LIST")] = manualSection("sec_LIST", "List", []);
		writeLibraryFile(DATA_FILE, library);
		const sectionDetails = { label: "Smart", description: null, group: "other", kind: "smart" };

		expect((await sendRequest("POST", "/sections", { ...sectionDetails, ...filmsRule, filter: { ...filmsRule.filter, statuses: ["nope"] } })).status).toBe(400);
		expect((await sendRequest("POST", "/sections", { ...sectionDetails, ...filmsRule, filter: { ...filmsRule.filter, extra: true } })).status).toBe(400);
		expect((await sendRequest("POST", "/sections", { ...sectionDetails, ...filmsRule, sort: { key: "custom", direction: "asc" } })).status).toBe(400);
		expect((await sendRequest("PUT", "/sections/sec_LIST", { label: "List", description: null, group: "backlog", ...filmsRule })).status).toBe(400);
		expect((await sendRequest("PUT", "/sections/sec_LIST", { label: "List", description: null, group: "backlog", filter: filmsRule.filter })).status).toBe(400);
	});
});

describe("POST /entries/:id/move (C3)", () => {
	it("takes the entry out of every other manual section and adds it to the target in one write", async () => {
		const movedEntry = makeEntry();
		const library = makeLibrary([movedEntry]);
		library.sections[asSectionId("sec_FROM")] = manualSection("sec_FROM", "From", [movedEntry.id]);
		library.sections[asSectionId("sec_TO")] = manualSection("sec_TO", "To", [], 2);
		writeLibraryFile(DATA_FILE, library);

		expect((await sendRequest("POST", `/entries/${movedEntry.id}/move`, { targetSectionId: "sec_TO" })).status).toBe(200);

		const sections = storedLibrary().sections;
		expect((sections[asSectionId("sec_FROM")] as ManualSection).entryIds).toEqual([]);
		expect((sections[asSectionId("sec_TO")] as ManualSection).entryIds).toEqual([movedEntry.id]);
	});

	it("rejects unknown and smart target sections", async () => {
		const movedEntry = makeEntry();
		const library = makeLibrary([movedEntry]);
		const smartSectionId = asSectionId("sec_SMART");
		library.sections[smartSectionId] = { id: smartSectionId, label: "Smart", description: null, group: "other", system: false, order: 2, kind: "smart", filter: EMPTY_FILTERS, sort: { key: "title", direction: "asc" } };
		writeLibraryFile(DATA_FILE, library);

		expect((await sendRequest("POST", `/entries/${movedEntry.id}/move`, { targetSectionId: "sec_NOPE" })).status).toBe(404);
		expect((await sendRequest("POST", `/entries/${movedEntry.id}/move`, { targetSectionId: "sec_SMART" })).status).toBe(400);
	});
});

describe("DELETE /entries/:id (B5)", () => {
	it("removes the entry from sections, franchises and relations, and deletes franchises left empty", async () => {
		const deletedEntry = makeEntry();
		const keptEntry = makeEntry();
		const library = makeLibrary([deletedEntry, keptEntry]);
		library.sections[asSectionId("sec_LIST")] = manualSection("sec_LIST", "List", [deletedEntry.id, keptEntry.id]);
		const soloFranchiseId = asFranchiseId("fr_SOLO");
		library.franchises = { [soloFranchiseId]: { id: soloFranchiseId, title: "Solo", coverUrl: null, entryIds: [deletedEntry.id] } };
		library.relations = [
			{ from: deletedEntry.id, to: keptEntry.id, kind: "sequel" },
			{ from: keptEntry.id, to: deletedEntry.id, kind: "related" },
		];
		library.dismissedRelations = [{ from: keptEntry.id, to: deletedEntry.id }];
		library.dismissedFranchiseSuggestions = [[deletedEntry.id], [deletedEntry.id, keptEntry.id]];
		writeLibraryFile(DATA_FILE, library);

		expect((await sendRequest("DELETE", `/entries/${deletedEntry.id}`)).status).toBe(200);

		const libraryAfterDelete = storedLibrary();
		expect(libraryAfterDelete.entries[deletedEntry.id]).toBeUndefined();
		expect((libraryAfterDelete.sections[asSectionId("sec_LIST")] as ManualSection).entryIds).toEqual([keptEntry.id]);
		expect(libraryAfterDelete.franchises).toEqual({});
		expect(libraryAfterDelete.relations).toEqual([]);
		expect(libraryAfterDelete.dismissedRelations).toEqual([]);
		expect(libraryAfterDelete.dismissedFranchiseSuggestions).toEqual([[keptEntry.id]]);
	});
});

describe("POST /entries/bulk (F7)", () => {
	const sendBulk = (body: unknown) => sendRequest<{ ok?: boolean; changedCount?: number; message?: string }>("POST", "/entries/bulk", body);

	it("moves entries into a section in the order sent, out of every other section", async () => {
		const firstEntry = makeEntry();
		const secondEntry = makeEntry();
		const library = makeLibrary([firstEntry, secondEntry]);
		library.sections[asSectionId("sec_FROM")] = manualSection("sec_FROM", "From", [firstEntry.id, secondEntry.id]);
		library.sections[asSectionId("sec_TO")] = manualSection("sec_TO", "To", [], 2);
		writeLibraryFile(DATA_FILE, library);

		const response = await sendBulk({ entryIds: [secondEntry.id, firstEntry.id], action: { type: "move", targetSectionId: "sec_TO" } });

		expect(response.status).toBe(200);
		const sections = storedLibrary().sections;
		expect((sections[asSectionId("sec_FROM")] as ManualSection).entryIds).toEqual([]);
		expect((sections[asSectionId("sec_TO")] as ManualSection).entryIds).toEqual([secondEntry.id, firstEntry.id]);
	});

	it("sets status through the status rules, and only touches entries that change", async () => {
		const backlogEntry = makeEntry({ status: "backlog" });
		const watchedEntry = makeEntry({ status: "watched" });
		writeLibraryFile(DATA_FILE, makeLibrary([backlogEntry, watchedEntry]));

		const response = await sendBulk({ entryIds: [backlogEntry.id, watchedEntry.id], action: { type: "setStatus", status: "watched" } });

		expect(response.body.changedCount).toBe(1);
		const { entries } = storedLibrary();
		expect(entries[backlogEntry.id].status).toBe("watched");
		expect(entries[backlogEntry.id].timestamps.lastFinished).toEqual(expect.any(Number));
		expect(entries[backlogEntry.id].timestamps.finishedCount).toBe(1);
		expect(entries[backlogEntry.id].timestamps.updated).toBeGreaterThan(1);
		expect(entries[watchedEntry.id].timestamps.updated).toBe(1);
	});

	it("sets media type and favorite", async () => {
		const firstEntry = makeEntry();
		const secondEntry = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([firstEntry, secondEntry]));

		await sendBulk({ entryIds: [firstEntry.id, secondEntry.id], action: { type: "setMediaType", mediaType: "film" } });
		await sendBulk({ entryIds: [firstEntry.id, secondEntry.id], action: { type: "setFavorite", favorite: true } });

		const { entries } = storedLibrary();
		expect([entries[firstEntry.id], entries[secondEntry.id]].map((entry) => [entry.mediaType, entry.favorite])).toEqual([
			["film", true],
			["film", true],
		]);
	});

	it("deletes entries and cleans up after them like a single delete", async () => {
		const deletedEntry = makeEntry();
		const otherDeletedEntry = makeEntry();
		const keptEntry = makeEntry();
		const library = makeLibrary([deletedEntry, otherDeletedEntry, keptEntry]);
		library.sections[asSectionId("sec_LIST")] = manualSection("sec_LIST", "List", [deletedEntry.id, keptEntry.id, otherDeletedEntry.id]);
		const pairFranchiseId = asFranchiseId("fr_PAIR");
		library.franchises = { [pairFranchiseId]: { id: pairFranchiseId, title: "Pair", coverUrl: null, entryIds: [deletedEntry.id, otherDeletedEntry.id] } };
		library.relations = [{ from: deletedEntry.id, to: keptEntry.id, kind: "sequel" }];
		library.dismissedRelations = [{ from: keptEntry.id, to: otherDeletedEntry.id }];
		library.dismissedFranchiseSuggestions = [[deletedEntry.id, otherDeletedEntry.id]];
		writeLibraryFile(DATA_FILE, library);

		expect((await sendBulk({ entryIds: [deletedEntry.id, otherDeletedEntry.id], action: { type: "delete" } })).status).toBe(200);

		const libraryAfterDelete = storedLibrary();
		expect(Object.keys(libraryAfterDelete.entries)).toEqual([keptEntry.id]);
		expect((libraryAfterDelete.sections[asSectionId("sec_LIST")] as ManualSection).entryIds).toEqual([keptEntry.id]);
		expect(libraryAfterDelete.franchises).toEqual({});
		expect(libraryAfterDelete.relations).toEqual([]);
		expect(libraryAfterDelete.dismissedRelations).toEqual([]);
		expect(libraryAfterDelete.dismissedFranchiseSuggestions).toEqual([]);
	});

	it("changes nothing when any entry id is unknown", async () => {
		const knownEntry = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([knownEntry]));

		const response = await sendBulk({ entryIds: [knownEntry.id, "ent_GONE"], action: { type: "delete" } });

		expect(response.status).toBe(400);
		expect(response.body.message).toContain("ent_GONE");
		expect(storedLibrary().entries[knownEntry.id]).toBeDefined();
	});

	it("refuses smart and unknown target sections, unknown actions and bad values", async () => {
		const entry = makeEntry();
		const library = makeLibrary([entry]);
		const smartSectionId = asSectionId("sec_SMART");
		library.sections[smartSectionId] = { id: smartSectionId, label: "Smart", description: null, group: "other", system: false, order: 2, kind: "smart", filter: EMPTY_FILTERS, sort: { key: "title", direction: "asc" } };
		writeLibraryFile(DATA_FILE, library);

		expect((await sendBulk({ entryIds: [entry.id], action: { type: "move", targetSectionId: "sec_SMART" } })).status).toBe(400);
		expect((await sendBulk({ entryIds: [entry.id], action: { type: "move", targetSectionId: "sec_NOPE" } })).status).toBe(404);
		expect((await sendBulk({ entryIds: [entry.id], action: { type: "rename" } })).status).toBe(400);
		expect((await sendBulk({ entryIds: [entry.id], action: { type: "setStatus", status: "finished" } })).status).toBe(400);
		expect((await sendBulk({ entryIds: [entry.id], action: { type: "setFavorite", favorite: "yes" } })).status).toBe(400);
		expect((await sendBulk({ entryIds: [], action: { type: "delete" } })).status).toBe(400);
	});
});

describe("PATCH /entries/:id", () => {
	it("fills in watch dates from a status change (C6)", async () => {
		const startedEntry = makeEntry({ status: "backlog" });
		writeLibraryFile(DATA_FILE, makeLibrary([startedEntry]));

		await sendRequest("PATCH", `/entries/${startedEntry.id}`, { status: "watching" });
		const { timestamps } = storedLibrary().entries[startedEntry.id];
		expect(timestamps.firstStarted).toEqual(expect.any(Number));
		expect(timestamps.lastStarted).toBe(timestamps.firstStarted);
	});

	it("saves hand-edited watch history as sent", async () => {
		const editedEntry = makeEntry({ status: "watched" });
		writeLibraryFile(DATA_FILE, makeLibrary([editedEntry]));

		await sendRequest("PATCH", `/entries/${editedEntry.id}`, { timestamps: { finishedCount: 3, lastFinished: 1700000000000 } });
		expect(storedLibrary().entries[editedEntry.id].timestamps).toMatchObject({ finishedCount: 3, lastFinished: 1700000000000 });
	});
});

describe("AniList sources (F1, F2)", () => {
	const newEntryBody = { title: "Frieren", mediaType: "tv", favorite: false, note: null, score: null, progress: null, coverOverride: null, totalEpisodesOverride: null, tags: [] };

	it("creates an entry with the AniList match picked while adding it, and relates it to the library", async () => {
		const sequel = makeEntry({ source: makeAnilistSource("200") });
		writeLibraryFile(DATA_FILE, makeLibrary([sequel]));
		const pickedSource = makeAnilistSource("100", { episodeDuration: 24, relations: [{ externalId: "200", relationType: "SEQUEL" }] });

		const response = await sendRequest<{ id: string }>("POST", "/entries", { ...newEntryBody, source: pickedSource });

		expect(response.status).toBe(201);
		const createdEntryId = asEntryId(response.body.id);
		expect(storedLibrary().entries[createdEntryId].source).toEqual({ ...pickedSource, format: null });
		expect(storedLibrary().relations).toEqual([{ from: createdEntryId, to: sequel.id, kind: "sequel" }]);
	});

	it("still creates an entry with no source, and refuses an invalid one", async () => {
		const unmatchedResponse = await sendRequest<{ id: string }>("POST", "/entries", newEntryBody);
		expect(storedLibrary().entries[asEntryId(unmatchedResponse.body.id)].source).toBeNull();

		const invalidResponse = await sendRequest<{ message: string }>("POST", "/entries", { ...newEntryBody, source: { ...makeAnilistSource("1"), relations: [{ externalId: 5 }] } });
		expect(invalidResponse).toEqual({ status: 400, body: { message: "Invalid relations" } });
	});

	it("applying a match relates the entry to entries whose sources link to it, and stores only known fields", async () => {
		const firstSeason = makeEntry({ source: makeAnilistSource("10", { relations: [{ externalId: "20", relationType: "SEQUEL" }] }) });
		const secondSeason = makeEntry();
		writeLibraryFile(DATA_FILE, makeLibrary([firstSeason, secondSeason]));

		await sendRequest("PUT", `/entries/${secondSeason.id}/source`, { ...makeAnilistSource("20"), format: "MOVIE", displayTitle: "stray" });

		const storedSecondSeason = storedLibrary().entries[secondSeason.id];
		// A source sent without the newer fields gets them empty
		expect(storedSecondSeason.source).toEqual({ ...makeAnilistSource("20"), episodeDuration: null, relations: [], format: "MOVIE" });
		expect(storedLibrary().relations).toEqual([{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" }]);
		// The media type follows AniList's format
		expect(storedSecondSeason.mediaType).toBe("film");
	});

	it("applying a match without a format, or one we don't know, leaves the media type alone", async () => {
		const ova = makeEntry({ mediaType: "ova" });
		writeLibraryFile(DATA_FILE, makeLibrary([ova]));

		await sendRequest("PUT", `/entries/${ova.id}/source`, makeAnilistSource("30"));
		expect(storedLibrary().entries[ova.id].mediaType).toBe("ova");
		await sendRequest("PUT", `/entries/${ova.id}/source`, { ...makeAnilistSource("30"), format: "SOMETHING_NEW" });
		expect(storedLibrary().entries[ova.id].mediaType).toBe("ova");
		expect((await sendRequest("PUT", `/entries/${ova.id}/source`, { ...makeAnilistSource("30"), format: 3 })).status).toBe(400);
	});
});

describe("text import (B1)", () => {
	it("round-trips a title with a tab through export and preview", async () => {
		const trickyEntry = makeEntry({ title: "Tab\tin title", note: "Two\nlines", status: "watching" });
		writeLibraryFile(DATA_FILE, makeLibrary([trickyEntry]));

		const exportedText = (await sendRequest<string>("GET", "/export")).body;
		const previewRows = (await sendRequest("POST", "/import/preview", { text: exportedText })).body;
		expect(previewRows).toEqual([expect.objectContaining({ title: "Tab\tin title", note: "Two\nlines", matchedEntryId: trickyEntry.id })]);
	});

	it("rejects invalid rows with a 400 that names them, and writes nothing", async () => {
		writeLibraryFile(DATA_FILE, makeLibrary());
		const validRow = { title: "New show", status: "backlog", mediaType: "tv", progress: null, totalEpisodesOverride: null, note: null, favorite: false, matchedEntryId: null };

		const response = await sendRequest<{ message: string }>("POST", "/import/commit", [validRow, { ...validRow, status: "finished" }]);
		expect(response.status).toBe(400);
		expect(response.body.message).toContain('row 2 ("New show"): invalid status');
		expect(storedLibrary().entries).toEqual({});
	});

	it("renames a matched entry when its title was edited in the preview", async () => {
		const matchedEntry = makeEntry({ title: "Old title", note: "Keep me" });
		writeLibraryFile(DATA_FILE, makeLibrary([matchedEntry]));

		const editedRow = { title: "  New title ", status: "backlog", mediaType: "tv", progress: 1, totalEpisodesOverride: null, note: null, favorite: false, matchedEntryId: matchedEntry.id };
		expect((await sendRequest("POST", "/import/commit", [editedRow])).status).toBe(200);
		expect(storedLibrary().entries[matchedEntry.id]).toMatchObject({ title: "New title", note: "Keep me", progress: 1 });
	});
});

describe("backups (L6)", () => {
	beforeEach(() => {
		fs.rmSync(BACKUP_DIR, { recursive: true, force: true });
		fs.rmSync(SETTINGS_FILE, { force: true });
	});

	/** Writes an empty backup file directly, so a test can have several without waiting a millisecond between them. */
	const writeBackupFile = (filename: string): void => {
		fs.mkdirSync(BACKUP_DIR, { recursive: true });
		fs.writeFileSync(path.join(BACKUP_DIR, filename), "{}");
	};

	const backupFilenames = (): string[] => fs.readdirSync(BACKUP_DIR).sort();

	const saveKeepCount = (keepCount: number) =>
		fetch(`${apiRoot}/settings`, {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ ...DEFAULT_SETTINGS, autoBackup: { ...DEFAULT_SETTINGS.autoBackup, keepCount } }),
		});

	it("names each kind of backup by who made it", async () => {
		writeLibraryFile(DATA_FILE, makeLibrary());

		const created = await sendRequest<{ filename: string }>("POST", "/backups");
		expect(created.body.filename).toMatch(/^animu-\d{17}\.json$/);

		expect((await sendRequest("POST", `/backups/${created.body.filename}/restore`)).status).toBe(200);

		const listed = await sendRequest<BackupInfo[]>("GET", "/backups");
		expect(listed.body.map((backup) => backup.kind).sort()).toEqual(["manual", "safety"]);
		expect(listed.body.find((backup) => backup.kind === "safety")?.filename).toMatch(/^animu-\d{17}-safety\.json$/);
	});

	it("keeps only the newest automatic backups, and never prunes manual or safety ones", async () => {
		writeBackupFile("animu-20260101000000000-auto.json");
		writeBackupFile("animu-20260102000000000-auto.json");
		writeBackupFile("animu-20260103000000000-auto.json");
		writeBackupFile("animu-20250101000000000.json");
		writeBackupFile("animu-20250101000000000-safety.json");

		expect((await saveKeepCount(2)).status).toBe(200);

		expect(backupFilenames()).toEqual([
			"animu-20250101000000000-safety.json",
			"animu-20250101000000000.json",
			"animu-20260102000000000-auto.json",
			"animu-20260103000000000-auto.json",
		]);
	});

	it("refuses a keep count below 1", async () => {
		expect((await saveKeepCount(0)).status).toBe(400);
	});

	it("downloads and deletes a backup", async () => {
		writeBackupFile("animu-20260101000000000-auto.json");

		const downloaded = await fetch(`${apiUrl}/backups/animu-20260101000000000-auto.json`);
		expect(downloaded.status).toBe(200);
		expect(downloaded.headers.get("content-disposition")).toContain("animu-20260101000000000-auto.json");
		expect(await downloaded.text()).toBe("{}");

		expect((await sendRequest("DELETE", "/backups/animu-20260101000000000-auto.json")).status).toBe(200);
		expect(backupFilenames()).toEqual([]);
	});

	it("answers 404 for a missing backup and 400 for a name that isn't a backup's", async () => {
		fs.mkdirSync(BACKUP_DIR, { recursive: true });

		expect((await sendRequest("GET", "/backups/animu-20260101000000000.json")).status).toBe(404);
		expect((await sendRequest("DELETE", "/backups/animu-20260101000000000.json")).status).toBe(404);
		expect((await sendRequest("DELETE", "/backups/..%2Fsettings.json")).status).toBe(400);
		expect((await sendRequest("POST", "/backups/notes.txt/restore")).status).toBe(400);
	});
});

describe("settings", () => {
	beforeEach(() => {
		fs.rmSync(SETTINGS_FILE, { force: true });
	});

	const saveSettings = (settings: unknown) =>
		fetch(`${apiRoot}/settings`, {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(settings),
		});

	it("saves keyboard shortcuts being turned off, and refuses a value that isn't true or false (F8)", async () => {
		expect((await saveSettings({ ...DEFAULT_SETTINGS, keyboardShortcuts: false })).status).toBe(200);
		expect(JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf-8")).keyboardShortcuts).toBe(false);

		expect((await saveSettings({ ...DEFAULT_SETTINGS, keyboardShortcuts: "off" })).status).toBe(400);
	});

	it("saves changed shortcut keys, drops ones set back to their default, and refuses clashes (F8)", async () => {
		const saved = await saveSettings({
			...DEFAULT_SETTINGS,
			shortcutKeys: { focusSearch: { key: "s", ctrl: false, extra: true }, openPalette: { key: "k", ctrl: true } },
		});
		expect(saved.status).toBe(200);
		expect(JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf-8")).shortcutKeys).toEqual({ focusSearch: { key: "s", ctrl: false } });

		expect((await saveSettings({ ...DEFAULT_SETTINGS, shortcutKeys: { focusSearch: { key: "?", ctrl: false } } })).status).toBe(400);
		expect((await saveSettings({ ...DEFAULT_SETTINGS, shortcutKeys: { openPalette: { key: "p", ctrl: true } } })).status).toBe(400);
	});

	it("saves Overview shelves, custom ones included, and refuses unknown, repeated or malformed ones", async () => {
		const customShelf = { kind: "custom", id: "shelf_abc123", title: " Comfy ", filter: { ...EMPTY_FILTERS, genres: ["Slice of Life"] }, sort: { key: "communityRating", direction: "desc" }, visible: true, startRandom: true };
		const shelves = [customShelf, ...DEFAULT_SETTINGS.overviewShelves.map((shelf) => ({ ...shelf, visible: shelf.id !== "sections" }))];
		expect((await saveSettings({ ...DEFAULT_SETTINGS, overviewShelves: shelves })).status).toBe(200);
		const stored = JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf-8")).overviewShelves;
		expect(stored[0]).toEqual({ ...customShelf, title: "Comfy" });
		expect(stored.find((shelf: { id: string }) => shelf.id === "sections").visible).toBe(false);

		const refused = [
			[...DEFAULT_SETTINGS.overviewShelves, { kind: "builtIn", id: "nonsense", visible: true, startRandom: false }],
			[...DEFAULT_SETTINGS.overviewShelves, DEFAULT_SETTINGS.overviewShelves[0]],
			[{ ...customShelf, sort: { key: "custom", direction: "asc" } }],
			[{ ...customShelf, title: "  " }],
			[{ ...customShelf, filter: { genres: [] } }],
			[{ ...customShelf, extra: true }],
		];
		for (const overviewShelves of refused) expect((await saveSettings({ ...DEFAULT_SETTINGS, overviewShelves })).status).toBe(400);
	});

	it("fills in Overview shelves missing from a settings file saved before they existed", async () => {
		fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ ...DEFAULT_SETTINGS, overviewShelves: [{ kind: "builtIn", id: "recentlyAdded", visible: false, startRandom: false }] }));
		const shelves = ((await (await fetch(`${apiRoot}/settings`)).json()) as { overviewShelves: { id: string; visible: boolean }[] }).overviewShelves;
		expect(shelves.map((shelf: { id: string }) => shelf.id)).toEqual(["continueWatching", "upNextInFranchises", "highlyRated", "backlogFilms", "recentlyAdded", "sections"]);
		expect(shelves.find((shelf) => shelf.id === "recentlyAdded")?.visible).toBe(false);
	});
});

describe("franchise search on AniList", () => {
	const searchFranchise = (body: unknown) => fetch(`${apiRoot}/sources/franchise`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

	it("refuses anything but a short list of AniList ids, without calling AniList", async () => {
		for (const externalIds of [[], ["abc"], [12], "21", Array.from({ length: 101 }, (_, index) => String(index))]) {
			expect((await searchFranchise({ externalIds })).status).toBe(400);
		}
	});
});

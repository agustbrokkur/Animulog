// The API over real HTTP, against a throwaway data folder.
import fs from "node:fs";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type Animu, asEntryId, asFranchiseId, asSectionId, EMPTY_FILTERS, type ManualSection, UNSORTED_SECTION_ID } from "@animulog/shared";
import { makeAnilistSource, makeEntry } from "../testUtils/entryFixtures.ts";
import { makeLibrary, readLibraryFile, writeLibraryFile } from "../testUtils/testDatabase.ts";
import { DATA_FILE } from "../utils/paths.ts";
import { routes } from "./index.ts";

vi.mock("../utils/paths.ts", async () => (await import("../testUtils/testDatabase.ts")).createTestDatabasePaths());

let server: Server;
let apiUrl: string;

beforeAll(async () => {
	const app = express();
	app.use(express.json());
	app.use("/api", routes);
	server = app.listen(0);
	await once(server, "listening");
	apiUrl = `http://localhost:${(server.address() as AddressInfo).port}/api/animu`;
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
		writeLibraryFile(DATA_FILE, library);

		expect((await sendRequest("DELETE", `/entries/${deletedEntry.id}`)).status).toBe(200);

		const libraryAfterDelete = storedLibrary();
		expect(libraryAfterDelete.entries[deletedEntry.id]).toBeUndefined();
		expect((libraryAfterDelete.sections[asSectionId("sec_LIST")] as ManualSection).entryIds).toEqual([keptEntry.id]);
		expect(libraryAfterDelete.franchises).toEqual({});
		expect(libraryAfterDelete.relations).toEqual([]);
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
		expect(storedLibrary().entries[createdEntryId].source).toEqual(pickedSource);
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

		await sendRequest("PUT", `/entries/${secondSeason.id}/source`, { ...makeAnilistSource("20"), format: "TV", displayTitle: "stray" });

		const storedSecondSeason = storedLibrary().entries[secondSeason.id];
		// A source sent without the newer fields gets them empty
		expect(storedSecondSeason.source).toEqual({ ...makeAnilistSource("20"), episodeDuration: null, relations: [] });
		expect(storedLibrary().relations).toEqual([{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" }]);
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

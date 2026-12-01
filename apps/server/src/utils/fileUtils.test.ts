import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { asEntryId, asSectionId, DEFAULT_SETTINGS, UNSORTED_SECTION_ID } from "@animulog/shared";
import { makeEntry } from "../testUtils/entryFixtures.ts";
import { makeLibrary, readLibraryFile, writeLibraryFile } from "../testUtils/testDatabase.ts";
import { readAnimuData, readSettings, withUnsortedFallback, writeFileAtomic } from "./fileUtils.ts";
import { DATA_FILE, SETTINGS_FILE } from "./paths.ts";

vi.mock("./paths.ts", async () => (await import("../testUtils/testDatabase.ts")).createTestDatabasePaths());

beforeEach(() => {
	fs.rmSync(DATA_FILE, { force: true });
});

describe("readAnimuData", () => {
	it("creates and saves an empty library with Unsorted when there's no data file (C8)", () => {
		const library = readAnimuData();

		expect(library.entries).toEqual({});
		expect(library.sections[UNSORTED_SECTION_ID]).toMatchObject({ label: "Unsorted", system: true, kind: "manual", entryIds: [] });
		expect(readLibraryFile(DATA_FILE)).toEqual(library);
	});

	it("fills in fields that entries and sections from older versions are missing", () => {
		const { tags: _tags, totalEpisodesOverride: _totalEpisodesOverride, ...entryFromOlderVersion } = makeEntry({ id: "ent_OLD" });
		const { description: _description, ...unsortedFromOlderVersion } = makeLibrary().sections[UNSORTED_SECTION_ID];
		writeLibraryFile(DATA_FILE, {
			...makeLibrary(),
			entries: { ent_OLD: entryFromOlderVersion },
			sections: { [UNSORTED_SECTION_ID]: unsortedFromOlderVersion },
		});

		const readLibrary = readAnimuData();
		expect(readLibrary.entries[asEntryId("ent_OLD")].tags).toEqual([]);
		expect(readLibrary.entries[asEntryId("ent_OLD")].totalEpisodesOverride).toBeNull();
		expect(readLibrary.sections[UNSORTED_SECTION_ID].description).toBeNull();
	});
});

describe("readSettings", () => {
	it("fills in autoBackup fields that an older settings file is missing (L6)", () => {
		fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
		fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ ...DEFAULT_SETTINGS, autoBackup: { enabled: true, intervalHours: 6 } }));

		expect(readSettings().autoBackup).toEqual({ enabled: true, intervalHours: 6, keepCount: DEFAULT_SETTINGS.autoBackup.keepCount });
	});

	it("turns keyboard shortcuts on for a settings file from before the setting existed (F8)", () => {
		const { keyboardShortcuts: _keyboardShortcuts, ...settingsWithoutShortcuts } = DEFAULT_SETTINGS;
		fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
		fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settingsWithoutShortcuts));

		expect(readSettings().keyboardShortcuts).toBe(true);
	});
});

describe("withUnsortedFallback", () => {
	it("shows entries that aren't in any manual section in Unsorted, without storing them", () => {
		const sectionedEntry = makeEntry();
		const unsectionedEntry = makeEntry();
		const library = makeLibrary([sectionedEntry, unsectionedEntry]);
		library.sections[UNSORTED_SECTION_ID] = { ...library.sections[UNSORTED_SECTION_ID], label: "Renamed Inbox" };
		const otherSectionId = asSectionId("sec_OTHER");
		library.sections[otherSectionId] = { id: otherSectionId, label: "Other", description: null, group: "backlog", system: false, order: 1, kind: "manual", entryIds: [sectionedEntry.id] };

		const displayedLibrary = withUnsortedFallback(library);
		const displayedUnsorted = displayedLibrary.sections[UNSORTED_SECTION_ID];

		expect(displayedUnsorted.kind === "manual" && displayedUnsorted.entryIds).toEqual([unsectionedEntry.id]);
		const storedUnsorted = library.sections[UNSORTED_SECTION_ID];
		expect(storedUnsorted.kind === "manual" && storedUnsorted.entryIds).toEqual([]);
	});
});

describe("writeFileAtomic", () => {
	it("writes the file and leaves no temporary file behind", () => {
		const targetFile = path.join(path.dirname(DATA_FILE), "nested", "atomic.json");
		writeFileAtomic(targetFile, '{"ok":true}');

		expect(fs.readFileSync(targetFile, "utf-8")).toBe('{"ok":true}');
		expect(fs.existsSync(`${targetFile}.tmp`)).toBe(false);
	});
});

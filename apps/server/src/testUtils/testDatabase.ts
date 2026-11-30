// A throwaway database folder for tests that read and write the data files. Tests replace
// utils/paths.ts with these paths, so the real library is never touched:
//
//   vi.mock("../utils/paths.ts", async () => (await import("../testUtils/testDatabase.ts")).createTestDatabasePaths());
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Animu } from "../models/animu.model.ts";
import { UNSORTED_SECTION_ID } from "../models/ids.ts";
import type { Entry } from "../models/entry.model.ts";

export const createTestDatabasePaths = () => {
	const databaseDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "animulog-test-"));
	return {
		DATABASE_DIR: databaseDirectory,
		DATA_FILE: path.join(databaseDirectory, "animu.json"),
		SETTINGS_FILE: path.join(databaseDirectory, "settings.json"),
		BACKUP_DIR: path.join(databaseDirectory, "backups"),
	};
};

/** A library holding `entries` and an empty Unsorted section. */
export const makeLibrary = (entries: Entry[] = []): Animu => ({
	entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
	sections: {
		[UNSORTED_SECTION_ID]: { id: UNSORTED_SECTION_ID, label: "Unsorted", description: null, group: "other", system: true, order: 0, kind: "manual", entryIds: [] },
	},
	franchises: {},
	relations: [],
});

/** Takes `unknown` so tests can also write data in older formats. */
export const writeLibraryFile = (dataFile: string, library: unknown): void => {
	fs.mkdirSync(path.dirname(dataFile), { recursive: true });
	fs.writeFileSync(dataFile, JSON.stringify(library, null, 2));
};

export const readLibraryFile = (dataFile: string): Animu => JSON.parse(fs.readFileSync(dataFile, "utf-8"));

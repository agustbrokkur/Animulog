import fs from "fs";
import path from "node:path";
import { DATA_FILE, SETTINGS_FILE } from "./paths.ts";
import { type Animu, asEntryId, DEFAULT_SETTINGS, isManualSection, type ManualSection, sectionedEntryIds, type Settings, UNSORTED_SECTION_ID, withOverviewShelfDefaults } from "@animulog/shared";

const createEmptyLibrary = (): Animu => {
	return {
		entries: {},
		sections: {
			[UNSORTED_SECTION_ID]: createUnsortedSection(0),
		},
		franchises: {},
		relations: [],
		dismissedRelations: [],
		dismissedFranchiseSuggestions: [],
	};
};

const createUnsortedSection = (order: number): ManualSection => ({
	id: UNSORTED_SECTION_ID,
	label: "Unsorted",
	description: null,
	group: "other",
	system: true,
	order,
	kind: "manual",
	entryIds: [],
});

export const readAnimuData = (): Animu => {
	if (!fs.existsSync(DATA_FILE)) {
		const emptyLibrary = createEmptyLibrary();
		writeAnimuData(emptyLibrary);
		return emptyLibrary;
	}

	const data: Animu = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
	// Entries written before `tags`/`totalEpisodesOverride` existed on the model are missing them
	// entirely (undefined, not null) — validation rejects undefined, so any update on an unmigrated
	// entry would fail. Backfilling here self-heals the file the next time each entry is saved.
	for (const entry of Object.values(data.entries)) {
		entry.tags ??= [];
		entry.totalEpisodesOverride ??= null;
	}
	// Sections written before `description` existed on the model are missing it entirely (undefined,
	// not null) — validation rejects undefined, so any update on an unmigrated section would fail.
	for (const section of Object.values(data.sections)) {
		section.description ??= null;
	}
	// Libraries (and backups) written before these lists existed don't have them.
	data.dismissedRelations ??= [];
	data.dismissedFranchiseSuggestions ??= [];

	return data;
};

export const writeAnimuData = (data: Animu): void => {
	writeFileAtomic(DATA_FILE, JSON.stringify(data, null, 2));
};

/**
 * Entries that don't belong to any manual section have nowhere to show up in the UI, so this folds
 * them into the Unsorted section (found by `UNSORTED_SECTION_ID`, so renaming it is safe) for display.
 *
 * Deliberately NOT part of `readAnimuData` — every write handler starts with a read, and mutating
 * `data.sections` there would turn this display-only membership into stored membership as a side
 * effect of an unrelated write. Callers must only use this on the response of a read-only route,
 * never on data that's about to be written back.
 */
export const withUnsortedFallback = (data: Animu): Animu => {
	const unsortedSection = data.sections[UNSORTED_SECTION_ID];
	if (!unsortedSection || !isManualSection(unsortedSection)) return data;

	const sectionedIds = sectionedEntryIds(data.sections);
	const unsortedEntryIds = new Set(unsortedSection.entryIds);
	const missingEntryIds = Object.keys(data.entries)
		.map(asEntryId)
		.filter((entryId) => !sectionedIds.has(entryId) && !unsortedEntryIds.has(entryId));

	if (missingEntryIds.length === 0) return data;

	return {
		...data,
		sections: {
			...data.sections,
			[unsortedSection.id]: { ...unsortedSection, entryIds: [...unsortedSection.entryIds, ...missingEntryIds] },
		},
	};
};

export const readSettings = (): Settings => {
	if (!fs.existsSync(SETTINGS_FILE)) {
		writeSettings(DEFAULT_SETTINGS);
		return DEFAULT_SETTINGS;
	}
	// Merge over DEFAULT_SETTINGS so settings.json files written before a new field existed still parse.
	// autoBackup is merged too, since it has gained fields of its own (keepCount).
	const storedSettings: Partial<Settings> = JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf-8"));
	return {
		...DEFAULT_SETTINGS,
		...storedSettings,
		autoBackup: { ...DEFAULT_SETTINGS.autoBackup, ...storedSettings.autoBackup },
		overviewShelves: withOverviewShelfDefaults(storedSettings.overviewShelves),
	};
};

export const writeSettings = (settings: Settings): void => {
	writeFileAtomic(SETTINGS_FILE, JSON.stringify(settings, null, 2));
};

/**
 * Writes to a temp file next to the target, flushes it to disk, then renames it over the target.
 * A rename replaces the file in one step, so a crash leaves either the old file or the new one,
 * never a half-written file.
 */
export const writeFileAtomic = (file: string, contents: string): void => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const tempFile = `${file}.tmp`;
	const tempFileDescriptor = fs.openSync(tempFile, "w");
	try {
		fs.writeFileSync(tempFileDescriptor, contents, "utf-8");
		fs.fsyncSync(tempFileDescriptor);
	} finally {
		fs.closeSync(tempFileDescriptor);
	}
	fs.renameSync(tempFile, file);
};

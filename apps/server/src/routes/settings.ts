import { type Request, type Response, Router } from "express";
import { DEFAULT_SHORTCUT_KEYS, type OverviewShelf, type Settings, SHORTCUT_IDS, sameKeyCombo, type ShortcutKeys } from "@animulog/shared";
import { validateSettings } from "../utils/validators.ts";
import { handleError } from "../utils/errorUtils.ts";
import { readSettings, writeSettings } from "../utils/fileUtils.ts";
import { pruneAutoBackups } from "../utils/backup.ts";

const settingsRouter = Router();

// Copies each changed shortcut's keys by name. One set back to its default keys is left out, so a later change
// to that default reaches it too.
const copyChangedShortcutKeys = (shortcutKeys: ShortcutKeys): ShortcutKeys => {
	const changedShortcutKeys: ShortcutKeys = {};
	for (const shortcutId of SHORTCUT_IDS) {
		const keyCombo = shortcutKeys[shortcutId];
		if (keyCombo && !sameKeyCombo(keyCombo, DEFAULT_SHORTCUT_KEYS[shortcutId])) {
			changedShortcutKeys[shortcutId] = { key: keyCombo.key, ctrl: keyCombo.ctrl };
		}
	}
	return changedShortcutKeys;
};

// Copies each shelf's fields by name, so nothing else in the request is stored
const copyOverviewShelves = (shelves: OverviewShelf[]): OverviewShelf[] =>
	shelves.map((shelf) =>
		shelf.kind === "builtIn"
			? { kind: "builtIn", id: shelf.id, visible: shelf.visible, startRandom: shelf.startRandom }
			: {
					kind: "custom",
					id: shelf.id,
					title: shelf.title.trim(),
					filter: shelf.filter,
					sort: { key: shelf.sort.key, direction: shelf.sort.direction },
					visible: shelf.visible,
					startRandom: shelf.startRandom,
				},
	);

// GET /api/settings
settingsRouter.get("/", (_: Request, res: Response) => {
	try {
		const settings = readSettings();

		res.status(200).json(settings);
	} catch (error: unknown) {
		handleError(res, error, "Error fetching settings");
	}
});

// PUT /api/settings
settingsRouter.put("/", (req: Request<any, any, Settings>, res: Response) => {
	try {
		const updatedSettings = req.body;
		const validated = validateSettings(updatedSettings);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		// Copy the fields by name so any extra keys in the request are never stored
		const settingsToSave: Settings = {
			defaultEntryStatus: updatedSettings.defaultEntryStatus,
			defaultSort: { key: updatedSettings.defaultSort.key, direction: updatedSettings.defaultSort.direction },
			defaultViewMode: updatedSettings.defaultViewMode,
			autoBackup: {
				enabled: updatedSettings.autoBackup.enabled,
				intervalHours: updatedSettings.autoBackup.intervalHours,
				keepCount: updatedSettings.autoBackup.keepCount,
			},
			anilistRequestsPerMinute: updatedSettings.anilistRequestsPerMinute,
			keyboardShortcuts: updatedSettings.keyboardShortcuts,
			shortcutKeys: copyChangedShortcutKeys(updatedSettings.shortcutKeys),
			overviewShelves: copyOverviewShelves(updatedSettings.overviewShelves),
		};

		writeSettings(settingsToSave);
		// A lowered keepCount takes effect now, not at the next automatic backup
		pruneAutoBackups();

		res.status(200).json(settingsToSave);
	} catch (error: unknown) {
		handleError(res, error, "Error updating settings");
	}
});

export { settingsRouter };

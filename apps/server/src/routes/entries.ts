import { type Request, type Response, Router } from "express";
import { asEntryId, asSectionId, type BulkEntryRequest, type CreateEntry, type Entry, type EntryId, type EntryPatch, type EntrySource, isManualSection, mediaTypeForSource } from "@animulog/shared";
import { newFranchiseId, newEntryId } from "../models/ids.ts";
import { isValidId, isValidString, validateBulkEntryRequest, validateCreateEntry, validateEntryPatch, validateEntrySource } from "../utils/validators.ts";
import { applyStatusChange, editsWatchHistory, forgetRecentStatusChange, timestampsForNewEntry } from "../services/statusHistory.ts";
import { syncSourceRelations } from "../services/sourceRelations.ts";
import { moveEntryIntoSection, removeEntryFromLibrary } from "../services/entryEdits.ts";
import { removeFromOtherFranchises, unknownEntryIds } from "../services/franchiseMembership.ts";
import { handleError } from "../utils/errorUtils.ts";
import { readAnimuData, readSettings, writeAnimuData } from "../utils/fileUtils.ts";

const entryRouter = Router();

/** The source to store, with its fields copied by name so extra keys sent by the browser are never saved. */
const storedSource = (source: EntrySource): EntrySource => ({
	provider: source.provider,
	externalId: source.externalId,
	fetchedAt: source.fetchedAt,
	englishTitle: source.englishTitle,
	japaneseTitle: source.japaneseTitle,
	synopsis: source.synopsis,
	studios: source.studios,
	genres: source.genres,
	coverUrl: source.coverUrl,
	totalEpisodes: source.totalEpisodes,
	communityRating: source.communityRating,
	airedFrom: source.airedFrom,
	airedTo: source.airedTo,
	episodeDuration: source.episodeDuration ?? null,
	format: source.format ?? null,
	relations: source.relations?.map((relation) => ({ externalId: relation.externalId, relationType: relation.relationType })) ?? [],
});

// GET /api/animu/entries
// List all entries
entryRouter.get("/", (_: Request, res: Response) => {
	try {
		const data = readAnimuData();
		const entries = Object.values(data.entries);

		res.status(200).json(entries);
	} catch (error: unknown) {
		handleError(res, error, "Error fetching entries");
	}
});

// POST /api/animu/entries
// Create entry
entryRouter.post("/", (req: Request<any, any, CreateEntry>, res: Response) => {
	try {
		const createdEntry = req.body;
		const validated = validateCreateEntry(createdEntry);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		const data = readAnimuData();
		const newId = newEntryId(Object.keys(data.entries));
		const now = Date.now();
		const status = createdEntry.status ?? readSettings().defaultEntryStatus;
		const newEntry: Entry = {
			id: newId,
			mediaType: createdEntry.mediaType,
			title: createdEntry.title,
			status,
			favorite: createdEntry.favorite,
			note: createdEntry.note,
			score: createdEntry.score,
			progress: createdEntry.progress,
			coverOverride: createdEntry.coverOverride,
			totalEpisodesOverride: createdEntry.totalEpisodesOverride,
			tags: createdEntry.tags,
			source: createdEntry.source ? storedSource(createdEntry.source) : null,
			timestamps: timestampsForNewEntry(status, now),
		};

		data.entries[newId] = newEntry;
		syncSourceRelations(data, newId);
		writeAnimuData(data);

		res.status(201).json({
			message: `Entry with id ${newEntry.id} created`,
			ok: true,
			id: newEntry.id,
		});
	} catch (error: unknown) {
		handleError(res, error, "Error creating entry");
	}
});

// GET /api/animu/entries/:id
// get single entry
entryRouter.get("/:id", (req: Request<{ id: string }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const data = readAnimuData();
		const entry = data.entries[asEntryId(id)];

		if (!entry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		res.status(200).json(entry);
	} catch (error: unknown) {
		handleError(res, error, "Error fetching entry");
	}
});

// PATCH /api/animu/entries/:id
// Changes only the fields sent. The server always sets timestamps.updated.
entryRouter.patch("/:id", (req: Request<{ id: string }, any, EntryPatch>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const patch = req.body;
		const validationMessage = validateEntryPatch(patch);
		if (validationMessage) {
			return res.status(400).json({
				message: validationMessage,
			});
		}

		const data = readAnimuData();
		const existingEntry = data.entries[asEntryId(id)];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		const now = Date.now();
		const { timestamps: timestampChanges, status: newStatus, ...fieldChanges } = patch;
		const entryWithFieldChanges: Entry = { ...existingEntry, ...fieldChanges };
		const entryWithNewStatus = newStatus === undefined ? entryWithFieldChanges : applyStatusChange(entryWithFieldChanges, newStatus, now);

		// Watch history edited by hand is saved as sent, without the status rules, and ends the undo window
		if (editsWatchHistory(timestampChanges)) forgetRecentStatusChange(entryWithNewStatus.id);

		data.entries[asEntryId(id)] = {
			...entryWithNewStatus,
			timestamps: { ...entryWithNewStatus.timestamps, ...timestampChanges, updated: now },
		};

		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error updating entry");
	}
});

// DELETE /api/animu/entries/:id
// Delete entry
entryRouter.delete("/:id", (req: Request<{ id: string }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const data = readAnimuData();
		const existingEntry = data.entries[asEntryId(id)];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		removeEntryFromLibrary(data, asEntryId(id));
		writeAnimuData(data);

		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error deleting entry");
	}
});

// POST /api/animu/entries/:id/move
// Puts the entry in `targetSectionId` and takes it out of every other manual section, in one write.
entryRouter.post("/:id/move", (req: Request<{ id: string }, any, { targetSectionId: string }>, res: Response) => {
	try {
		const { id } = req.params;
		const targetSectionId = req.body?.targetSectionId;
		if (!isValidId(id) || !isValidId(targetSectionId)) {
			return res.status(400).json({
				message: "Invalid entry or section id",
			});
		}

		const data = readAnimuData();
		const entryId = asEntryId(id);
		const targetSection = data.sections[asSectionId(targetSectionId)];

		if (!data.entries[entryId]) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}
		if (!targetSection) {
			return res.status(404).json({
				message: `Section id "${targetSectionId}" not found`,
			});
		}
		if (!isManualSection(targetSection)) {
			return res.status(400).json({
				message: `Section "${targetSection.label}" is a smart section; entries can't be moved into it`,
			});
		}

		moveEntryIntoSection(data, entryId, targetSection);
		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error moving entry");
	}
});

// POST /api/animu/entries/bulk
// Applies one action to many entries, in one write. Nothing is changed if any id is unknown.
// Status changes follow the same rules as a single PATCH, so started/finished dates are recorded.
entryRouter.post("/bulk", (req: Request<any, any, BulkEntryRequest>, res: Response) => {
	try {
		const validationMessage = validateBulkEntryRequest(req.body);
		if (validationMessage) {
			return res.status(400).json({
				message: validationMessage,
			});
		}

		const { action } = req.body;
		// In the order sent, which is the order a move appends them in
		const entryIds = [...new Set(req.body.entryIds)].map(asEntryId);
		const data = readAnimuData();

		const missingIds = unknownEntryIds(data, entryIds);
		if (missingIds.length > 0) {
			return res.status(400).json({
				message: `Unknown entry ids: ${missingIds.join(", ")}`,
			});
		}

		const now = Date.now();
		const changedEntryIds: EntryId[] = [];
		const updateEntry = (entryId: EntryId, updatedEntry: Entry) => {
			data.entries[entryId] = { ...updatedEntry, timestamps: { ...updatedEntry.timestamps, updated: now } };
			changedEntryIds.push(entryId);
		};

		switch (action.type) {
			case "move": {
				const targetSection = data.sections[asSectionId(action.targetSectionId)];
				if (!targetSection) {
					return res.status(404).json({
						message: `Section id "${action.targetSectionId}" not found`,
					});
				}
				if (!isManualSection(targetSection)) {
					return res.status(400).json({
						message: `Section "${targetSection.label}" is a smart section; entries can't be moved into it`,
					});
				}
				for (const entryId of entryIds) moveEntryIntoSection(data, entryId, targetSection);
				changedEntryIds.push(...entryIds);
				break;
			}
			case "setStatus":
				for (const entryId of entryIds) {
					const existingEntry = data.entries[entryId];
					if (existingEntry.status !== action.status) updateEntry(entryId, applyStatusChange(existingEntry, action.status, now));
				}
				break;
			case "setMediaType":
				for (const entryId of entryIds) {
					const existingEntry = data.entries[entryId];
					if (existingEntry.mediaType !== action.mediaType) updateEntry(entryId, { ...existingEntry, mediaType: action.mediaType });
				}
				break;
			case "setFavorite":
				for (const entryId of entryIds) {
					const existingEntry = data.entries[entryId];
					if (existingEntry.favorite !== action.favorite) updateEntry(entryId, { ...existingEntry, favorite: action.favorite });
				}
				break;
			case "delete":
				for (const entryId of entryIds) removeEntryFromLibrary(data, entryId);
				changedEntryIds.push(...entryIds);
				break;
		}

		writeAnimuData(data);
		res.status(200).json({ ok: true, changedCount: changedEntryIds.length });
	} catch (error: unknown) {
		handleError(res, error, "Error updating entries");
	}
});

// PUT /api/animu/entries/:id/franchise
// Assigns the entry to the franchise matching `title` (case-insensitive), creating one if none matches.
// Passing title: null clears the entry's franchise membership. The entry is always removed from
// whatever franchise it previously belonged to first; a franchise left with no entries is deleted.
entryRouter.put("/:id/franchise", (req: Request<{ id: string }, any, { title: string | null }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const { title } = req.body;
		if (title !== null && !isValidString(title)) {
			return res.status(400).json({
				message: "Invalid franchise title",
			});
		}

		const data = readAnimuData();
		const entryId = asEntryId(id);
		const existingEntry = data.entries[entryId];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		const trimmedTitle = title?.trim() ?? null;
		const existingTarget = trimmedTitle === null ? undefined : Object.values(data.franchises).find((franchise) => franchise.title.toLowerCase() === trimmedTitle.toLowerCase());
		removeFromOtherFranchises(data, [entryId], existingTarget?.id ?? null);

		if (trimmedTitle !== null) {
			let target = existingTarget;
			if (!target) {
				const newId = newFranchiseId(Object.keys(data.franchises));
				target = { id: newId, title: trimmedTitle, coverUrl: existingEntry.coverOverride ?? existingEntry.source?.coverUrl ?? null, entryIds: [], customOrder: false };
				data.franchises[newId] = target;
			}
			if (!target.entryIds.includes(entryId)) target.entryIds.push(entryId);
		}

		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error updating entry franchise");
	}
});

// PUT /api/animu/entries/:id/source
// Applies a chosen provider match (from manual search or the picker) as the entry's source cache,
// and links the entry to the library entries the provider says it's related to.
entryRouter.put("/:id/source", (req: Request<{ id: string }, any, EntrySource>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const source = req.body;
		const validated = validateEntrySource(source);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		const data = readAnimuData();
		const existingEntry = data.entries[asEntryId(id)];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		existingEntry.source = storedSource(source);
		// A refetch also corrects the media type, e.g. an entry added as TV that AniList lists as a film
		existingEntry.mediaType = mediaTypeForSource(source) ?? existingEntry.mediaType;
		existingEntry.timestamps.updated = Date.now();
		syncSourceRelations(data, existingEntry.id);

		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error updating entry source");
	}
});

export { entryRouter };

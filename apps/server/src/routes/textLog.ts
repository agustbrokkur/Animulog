import { type Request, type Response, Router } from "express";
import type { Entry } from "../models/entry.model.ts";
import { asEntryId, newEntryId } from "../models/ids.ts";
import { applyStatusChange, timestampsForNewEntry } from "../services/statusHistory.ts";
import { handleError } from "../utils/errorUtils.ts";
import { readAnimuData, writeAnimuData } from "../utils/fileUtils.ts";
import { formatLog, parseLog, type ImportRow } from "../utils/textLog.ts";
import { validateImportRows } from "../utils/validators.ts";

// The format itself (and why it looks the way it does) is described in utils/textLog.ts.
const textLogRouter = Router();

// GET /api/animu/export
// The library as a plain-text log, grouped by status.
textLogRouter.get("/export", (_: Request, res: Response) => {
    try {
        const data = readAnimuData();

        res.status(200)
            .type("text/plain")
            .set("Content-Disposition", "attachment; filename=\"animulog-export.txt\"")
            .send(formatLog(Object.values(data.entries)));
    } catch (error: unknown) {
        handleError(res, error, "Error exporting library");
    }
});

// POST /api/animu/import/preview
// Parses the exported format back into rows without writing anything, so the caller can review/edit before committing.
textLogRouter.post("/import/preview", (req: Request<any, any, { text: string }>, res: Response) => {
    try {
        const { text } = req.body;
        if (typeof text !== "string") {
            return res.status(400).json({
                message: "Invalid text"
            });
        }

        const data = readAnimuData();
        const rows = parseLog(text, Object.values(data.entries));

        res.status(200).json(rows);
    } catch (error: unknown) {
        handleError(res, error, "Error previewing import");
    }
});

// POST /api/animu/import/commit
// Applies a (possibly hand-edited) set of previewed rows: updates matched entries, creates the rest.
// Nothing is written unless every row is valid.
textLogRouter.post("/import/commit", (req: Request<any, any, ImportRow[]>, res: Response) => {
    try {
        const rows = req.body;
        const data = readAnimuData();

        const validationMessage = validateImportRows(rows, (entryId) => data.entries[asEntryId(entryId)] !== undefined);
        if (validationMessage) {
            return res.status(400).json({
                message: validationMessage
            });
        }

        const now = Date.now();

        for (const row of rows) {
            const title = row.title.trim();
            const note = row.note?.trim() ? row.note.trim() : null;
            const existing = row.matchedEntryId ? data.entries[asEntryId(row.matchedEntryId)] : undefined;

            if (existing) {
                // Status goes through the same rules as the entry panel, so imports fill in watch dates too
                const entryWithNewStatus = applyStatusChange(existing, row.status, now);
                data.entries[existing.id] = {
                    ...entryWithNewStatus,
                    // A title edited in the preview renames the matched entry
                    title,
                    mediaType: row.mediaType,
                    progress: row.progress,
                    totalEpisodesOverride: row.totalEpisodesOverride,
                    favorite: row.favorite,
                    // An empty note in the log keeps the entry's note rather than clearing it
                    note: note ?? existing.note,
                    timestamps: { ...entryWithNewStatus.timestamps, updated: now },
                };
            } else {
                const newId = newEntryId(Object.keys(data.entries));
                const newEntry: Entry = {
                    id: newId,
                    mediaType: row.mediaType,
                    title,
                    status: row.status,
                    favorite: row.favorite,
                    note,
                    score: null,
                    progress: row.progress,
                    coverOverride: null,
                    totalEpisodesOverride: row.totalEpisodesOverride,
                    tags: [],
                    source: null,
                    timestamps: timestampsForNewEntry(row.status, now),
                };
                data.entries[newId] = newEntry;
            }
        }

        writeAnimuData(data);
        res.status(200).json({ ok: true });
    } catch (error: unknown) {
        handleError(res, error, "Error committing import");
    }
});

export { textLogRouter };

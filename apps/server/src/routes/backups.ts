import { type Request, type Response, Router } from "express";
import { createBackup, deleteBackup, listBackups, readBackup, restoreBackup } from "../utils/backup.ts";
import { handleError } from "../utils/errorUtils.ts";

const backupRouter = Router();

// GET /api/animu/backups
// list existing backups, newest first
backupRouter.get("/", (_: Request, res: Response) => {
	try {
		res.status(200).json(listBackups());
	} catch (error: unknown) {
		handleError(res, error, "Error listing backups");
	}
});

// POST /api/animu/backups
// create a new backup of the current data
backupRouter.post("/", (_: Request, res: Response) => {
	try {
		const backupFilename = createBackup("manual");

		res.status(201).json({ filename: backupFilename });
	} catch (error: unknown) {
		handleError(res, error, "Error creating backup");
	}
});

// GET /api/animu/backups/:filename
// download a backup file
backupRouter.get("/:filename", (req: Request<{ filename: string }>, res: Response) => {
	try {
		const { filename } = req.params;
		const backupContents = readBackup(filename);

		res.status(200).type("application/json").attachment(filename).send(backupContents);
	} catch (error: unknown) {
		handleError(res, error, "Error reading backup");
	}
});

// DELETE /api/animu/backups/:filename
// delete a backup of any kind
backupRouter.delete("/:filename", (req: Request<{ filename: string }>, res: Response) => {
	try {
		deleteBackup(req.params.filename);

		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error deleting backup");
	}
});

// POST /api/animu/backups/:filename/restore
// restore animu.json from an existing backup, safety-backing up the current state first
backupRouter.post("/:filename/restore", (req: Request<{ filename: string }>, res: Response) => {
	try {
		restoreBackup(req.params.filename);

		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error restoring backup");
	}
});

export { backupRouter };

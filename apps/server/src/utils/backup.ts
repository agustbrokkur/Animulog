import fs from "fs";
import type { BackupInfo, BackupKind } from "@animulog/shared";
import path from "node:path";
import { readSettings, writeFileAtomic } from "./fileUtils.ts";
import { BACKUP_DIR, DATA_FILE } from "./paths.ts";
import { UserFacingError } from "./errorUtils.ts";

// animu-YYYYMMDDHHMMSSmmm[-auto|-safety].json: the creation time in UTC down to the millisecond, then the kind.
// Manual backups have no suffix, so backups made before kinds existed count as manual and are never pruned.
const BACKUP_FILENAME_PATTERN = /^animu-(\d{17})(?:-(auto|safety))?\.json$/;

const FILENAME_SUFFIX_BY_KIND: Record<BackupKind, string> = { auto: "-auto", manual: "", safety: "-safety" };

/** The kind and the creation-time digits in a backup's filename, or null when it isn't a backup's name. */
const parseBackupFilename = (filename: string): { kind: BackupKind; timestampDigits: string } | null => {
	const filenameMatch = BACKUP_FILENAME_PATTERN.exec(filename);
	if (!filenameMatch) return null;
	const kindSuffix = filenameMatch[2] as "auto" | "safety" | undefined;
	return { kind: kindSuffix ?? "manual", timestampDigits: filenameMatch[1] };
};

/**
 * The path of an existing backup. Only names matching the pattern are accepted, so a request can't reach
 * a file outside the backup folder (`../settings.json`).
 */
const existingBackupPath = (filename: string): string => {
	if (!parseBackupFilename(filename)) {
		throw new UserFacingError(`Invalid backup filename "${filename}"`, 400);
	}
	const backupPath = path.join(BACKUP_DIR, filename);
	if (!fs.existsSync(backupPath)) {
		throw new UserFacingError(`Backup "${filename}" not found`, 404);
	}
	return backupPath;
};

export const createBackup = (kind: BackupKind): string => {
	if (!fs.existsSync(DATA_FILE)) {
		throw new UserFacingError("There is no library data to back up yet", 409);
	}
	fs.mkdirSync(BACKUP_DIR, { recursive: true });

	// All digits of the ISO time: 17 digits down to the millisecond, e.g. 20261122140307123
	const timestampDigits = new Date().toISOString().replace(/\D/g, "");
	const backupFileName = `animu-${timestampDigits}${FILENAME_SUFFIX_BY_KIND[kind]}.json`;
	const backupPath = path.join(BACKUP_DIR, backupFileName);

	// COPYFILE_EXCL: throw instead of overwriting if a backup with this name already exists.
	fs.copyFileSync(DATA_FILE, backupPath, fs.constants.COPYFILE_EXCL);

	// On Windows, copying keeps the source file's modified time, so set it to now.
	// listBackups uses this time as the backup's creation date.
	const now = new Date();
	fs.utimesSync(backupPath, now, now);

	return backupFileName;
};

export const listBackups = (): BackupInfo[] => {
	if (!fs.existsSync(BACKUP_DIR)) {
		return [];
	}

	return fs
		.readdirSync(BACKUP_DIR)
		.flatMap((filename) => {
			const parsedFilename = parseBackupFilename(filename);
			if (!parsedFilename) return [];
			const fileStats = fs.statSync(path.join(BACKUP_DIR, filename));
			return [{ filename, kind: parsedFilename.kind, createdAt: fileStats.mtimeMs, sizeBytes: fileStats.size }];
		})
		.sort((newer, older) => older.createdAt - newer.createdAt); // newest first
};

/** The backup file's contents, for downloading. */
export const readBackup = (filename: string): string => fs.readFileSync(existingBackupPath(filename), "utf-8");

export const deleteBackup = (filename: string): void => {
	fs.unlinkSync(existingBackupPath(filename));
};

/**
 * Deletes the oldest automatic backups beyond `autoBackup.keepCount`. Manual and safety backups are never touched.
 * Ordered by the time in the filename, which stays right even if a file's modified time changes.
 */
export const pruneAutoBackups = (): void => {
	if (!fs.existsSync(BACKUP_DIR)) return;
	const { keepCount } = readSettings().autoBackup;

	const autoBackupsNewestFirst = fs
		.readdirSync(BACKUP_DIR)
		.flatMap((filename) => {
			const parsedFilename = parseBackupFilename(filename);
			return parsedFilename?.kind === "auto" ? [{ filename, timestampDigits: parsedFilename.timestampDigits }] : [];
		})
		.sort((newer, older) => older.timestampDigits.localeCompare(newer.timestampDigits));

	for (const expiredBackup of autoBackupsNewestFirst.slice(keepCount)) {
		fs.unlinkSync(path.join(BACKUP_DIR, expiredBackup.filename));
	}
};

// Restoring is destructive to the current animu.json, so a safety backup of the current
// state is always taken first — restoring never has a one-way-door outcome.
export const restoreBackup = (filename: string): void => {
	const backupPath = existingBackupPath(filename);

	createBackup("safety");
	const backupContents = fs.readFileSync(backupPath, "utf-8");
	writeFileAtomic(DATA_FILE, backupContents);
};

export const checkAutoBackup = (): void => {
	try {
		if (!fs.existsSync(DATA_FILE)) return; // Nothing to backup yet

		const { autoBackup } = readSettings();
		if (!autoBackup.enabled) return;

		// Counted from the newest backup of any kind, so a manual backup also resets the timer
		const backups = listBackups();
		const newestBackup = backups[0];
		const dueAt = (newestBackup?.createdAt ?? 0) + autoBackup.intervalHours * 60 * 60 * 1000;

		if (Date.now() >= dueAt) {
			createBackup("auto");
			pruneAutoBackups();
		}
	} catch (autoBackupError) {
		console.error("Auto-backup check failed:", autoBackupError);
	}
};

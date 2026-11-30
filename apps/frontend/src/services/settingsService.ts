import { request } from "./api";
import type { BackupInfo, ImportRow, Settings } from "@animulog/shared";

export const getSettings = () => request<Settings>("/settings", "Couldn't get settings");

export const updateSettings = (settings: Settings) => request<Settings>("/settings", "Couldn't update settings", { method: "PUT", body: settings });

export const getBackups = () => request<BackupInfo[]>("/animu/backups", "Couldn't get backups");

export const createBackup = () => request(`/animu/backups`, "Couldn't create a backup", { method: "POST" });

// Fetched as text rather than linked to, so a failure shows a toast instead of opening an error page
export const downloadBackup = (filename: string) => request<string>(`/animu/backups/${filename}`, "Couldn't download the backup", { responseType: "text" });

export const deleteBackup = (filename: string) => request(`/animu/backups/${filename}`, "Couldn't delete the backup", { method: "DELETE" });

export const restoreBackup = (filename: string) => request(`/animu/backups/${filename}/restore`, "Couldn't restore backup", { method: "POST" });

export const exportLog = () => request<string>(`/animu/export`, "Couldn't export the library", { responseType: "text" });

export const previewImport = (text: string) => request<ImportRow[]>("/animu/import/preview", "Couldn't preview import", { method: "POST", body: { text } });

export const commitImport = (rows: ImportRow[]) => request("/animu/import/commit", "Couldn't commit import", { method: "POST", body: rows });

// context/CommandPaletteProvider.tsx
import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { asSectionId, type EntryId, isManualSection, needsSourceFetch } from "@animulog/shared";
import { CommandPaletteContext, type CommandPaletteContextValue } from "../hooks/useCommandPalette";
import { useEntryPanel } from "../hooks/useEntryPanel";
import { useAnimu, useReorderSectionEntries } from "../hooks/useAnime";
import { useCreateBackup } from "../hooks/useSettings";
import { useShortcut } from "../hooks/useShortcut";
import { useStartBatchFetch } from "../hooks/useSources";
import { CommandPalette } from "../components/commandPalette/CommandPalette";
import { ShortcutListDialog } from "../components/commandPalette/ShortcutListDialog";
import { CreateEntryDialog } from "../components/entry/CreateEntryDialog";
import { sectionEntryIds } from "../utils/sectionMembership";
import type { PaletteCommandId } from "../utils/paletteItems";

type OpenDialog = "palette" | "shortcutList" | "addEntry" | null;

/** Holds the command palette, the shortcut list and the palette's Add entry dialog, and listens for Ctrl+K and `?`. */
export const CommandPaletteProvider = ({ children }: { children: ReactNode }) => {
	const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
	const closeDialog = () => setOpenDialog(null);

	const { data: library } = useAnimu();
	const { sectionId } = useParams();
	const navigate = useNavigate();
	const { openPanel } = useEntryPanel();
	const { mutate: reorderSectionEntries } = useReorderSectionEntries();
	const { mutate: startBatchFetch } = useStartBatchFetch();
	const { mutate: createBackup } = useCreateBackup();

	useShortcut("openPalette", () => setOpenDialog("palette"), { context: "pageOrEntryPanel" });
	useShortcut("showShortcuts", () => setOpenDialog("shortcutList"), { context: "pageOrEntryPanel" });

	// Like the section page's own Add button: on a manual section's page, the new entry goes into that section
	const handleEntryCreated = (entryId: EntryId) => {
		closeDialog();
		const currentSection = sectionId && library ? library.sections[asSectionId(sectionId)] : undefined;
		if (currentSection && library && isManualSection(currentSection)) {
			reorderSectionEntries({ sectionId: currentSection.id, entryIds: [...sectionEntryIds(currentSection, library), entryId] });
		}
		openPanel(entryId);
	};

	const fetchMissingSources = () => {
		const missingCount = library ? Object.values(library.entries).filter(needsSourceFetch).length : null;
		if (missingCount === 0) {
			toast("Every entry already has a source");
			return;
		}
		startBatchFetch(
			{ mode: "missing" },
			{
				onSuccess: ({ jobId }) =>
					toast(missingCount === null ? "Fetching missing sources" : `Fetching sources for ${missingCount} ${missingCount === 1 ? "entry" : "entries"}`, {
						action: { label: "View progress", onClick: () => navigate(`/source-manager?job=${encodeURIComponent(jobId)}`) },
					}),
			},
		);
	};

	const runCommand = (commandId: PaletteCommandId) => {
		if (commandId === "addEntry") setOpenDialog("addEntry");
		else if (commandId === "showShortcuts") setOpenDialog("shortcutList");
		else if (commandId === "fetchMissingSources") fetchMissingSources();
		else createBackup(undefined, { onSuccess: () => toast("Backup created") });
	};

	const contextValue = useMemo<CommandPaletteContextValue>(
		() => ({
			openPalette: () => setOpenDialog("palette"),
			openShortcutList: () => setOpenDialog("shortcutList"),
		}),
		[],
	);

	return (
		<CommandPaletteContext.Provider value={contextValue}>
			{children}
			{openDialog === "palette" && <CommandPalette onClose={closeDialog} onRunCommand={runCommand} />}
			{openDialog === "shortcutList" && <ShortcutListDialog onClose={closeDialog} />}
			{openDialog === "addEntry" && <CreateEntryDialog onCancel={closeDialog} onCreated={handleEntryCreated} />}
		</CommandPaletteContext.Provider>
	);
};

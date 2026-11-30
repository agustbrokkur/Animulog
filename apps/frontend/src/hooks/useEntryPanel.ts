// hooks/useEntryPanel.ts
import { createContext, useContext } from "react";

export interface EntryPanelContextValue {
	openEntryId: string | null;
	openPanel: (entryId: string) => void;
	closePanel: () => void;
}

/** Provided by `EntryPanelProvider` (context/EntryPanelProvider.tsx). Kept apart from it so that file only exports a component, which fast refresh needs. */
export const EntryPanelContext = createContext<EntryPanelContextValue | null>(null);

export const useEntryPanel = (): EntryPanelContextValue => {
	const entryPanel = useContext(EntryPanelContext);
	if (!entryPanel) throw new Error("useEntryPanel must be used within an EntryPanelProvider");
	return entryPanel;
};

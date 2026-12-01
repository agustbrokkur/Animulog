// hooks/useCommandPalette.ts
import { createContext, useContext } from "react";

export interface CommandPaletteContextValue {
	openPalette: () => void;
	openShortcutList: () => void;
}

/** Provided by `CommandPaletteProvider` (context/CommandPaletteProvider.tsx). Kept apart from it so that file only exports a component, which fast refresh needs. */
export const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null);

export const useCommandPalette = (): CommandPaletteContextValue => {
	const commandPalette = useContext(CommandPaletteContext);
	if (!commandPalette) throw new Error("useCommandPalette must be used within a CommandPaletteProvider");
	return commandPalette;
};

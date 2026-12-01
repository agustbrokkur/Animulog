import { Breadcrumb } from "./Breadcrumb";
import styled from "styled-components";
import { Search } from "lucide-react";
import { useCommandPalette } from "../../../hooks/useCommandPalette";
import { useKeyboardShortcutsEnabled } from "../../../hooks/useShortcut";
import { SHORTCUTS } from "../../../types/shortcuts";
import { isMacPlatform, keyCapsFor } from "../../../utils/keyboardShortcuts";
import { KeyCaps } from "../../ui/KeyCaps";

const Wrap = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	min-height: 60px;
	height: 60px;
	padding: 0 24px;
	overflow-y: auto;
	border-bottom: 1px solid var(--border);
	background: var(--bg-2);
`;

const PaletteButton = styled.button`
	display: flex;
	align-items: center;
	gap: 8px;
	flex-shrink: 0;
	height: 34px;
	padding: 0 8px 0 12px;
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: var(--bg-3);
	color: var(--text-dimmer);
	font-family: inherit;
	font-size: 13px;
	cursor: pointer;
	transition:
		border-color 0.1s,
		color 0.1s;

	&:hover {
		border-color: var(--border-bright);
		color: var(--text-dim);
	}
`;

export const Toolbar = () => {
	const { openPalette } = useCommandPalette();
	const shortcutsEnabled = useKeyboardShortcutsEnabled();
	const isMac = isMacPlatform();
	const paletteKeyCombo = SHORTCUTS.openPalette.keyCombos[0];

	return (
		<Wrap>
			<Breadcrumb />
			<PaletteButton
				type="button"
				onClick={openPalette}
				aria-keyshortcuts={shortcutsEnabled ? (isMac ? "Meta+K" : "Control+K") : undefined}
				title="Find entries, sections, franchises, pages and commands"
			>
				<Search size={14} />
				Search…
				{shortcutsEnabled && <KeyCaps keyCaps={keyCapsFor(paletteKeyCombo, isMac)} />}
			</PaletteButton>
		</Wrap>
	);
};

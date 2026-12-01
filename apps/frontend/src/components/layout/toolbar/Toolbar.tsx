import { Breadcrumb } from "./Breadcrumb";
import styled from "styled-components";
import { Menu, Search } from "lucide-react";
import { useCommandPalette } from "../../../hooks/useCommandPalette";
import { useKeyboardShortcutsEnabled, useShortcutKeys } from "../../../hooks/useShortcut";
import { ariaKeyShortcutsFor, isMacPlatform, keyCapsFor } from "../../../utils/keyboardShortcuts";
import { KeyCaps } from "../../ui/KeyCaps";
import { NARROW_LAYOUT, PHONE_LAYOUT } from "../../../styles/breakpoints";

const Wrap = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	min-height: var(--toolbar-h);
	height: var(--toolbar-h);
	padding: 0 24px;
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
	color: var(--text-dim);
	font-family: inherit;
	font-size: var(--font-size-sm);
	cursor: pointer;
	transition:
		border-color 0.1s,
		color 0.1s;

	&:hover {
		border-color: var(--border-bright);
		color: var(--text);
	}

	@media ${PHONE_LAYOUT} {
		padding: 0 10px;

		> :not(svg) {
			display: none;
		}
	}
`;

/** Opens the sidebar drawer. Only shown in the narrow layout. */
const MenuButton = styled.button`
	display: none;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	width: 34px;
	height: 34px;
	margin-left: -8px;
	border: none;
	border-radius: var(--radius);
	background: none;
	color: var(--text-dim);
	cursor: pointer;

	&:hover {
		background: var(--bg-4);
		color: var(--text);
	}

	@media ${NARROW_LAYOUT} {
		display: flex;
	}
`;

const Start = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
	flex: 1;
	min-width: 0;
`;

interface ToolbarProps {
	onOpenMenu: () => void;
	menuOpen: boolean;
}

export const Toolbar = ({ onOpenMenu, menuOpen }: ToolbarProps) => {
	const { openPalette } = useCommandPalette();
	const shortcutsEnabled = useKeyboardShortcutsEnabled();
	const isMac = isMacPlatform();
	const paletteKeyCombo = useShortcutKeys().openPalette;

	return (
		<Wrap>
			<Start>
				<MenuButton type="button" aria-label="Open menu" aria-controls="sidebar" aria-expanded={menuOpen} onClick={onOpenMenu}>
					<Menu size={18} />
				</MenuButton>
				<Breadcrumb />
			</Start>
			<PaletteButton
				type="button"
				onClick={openPalette}
				aria-keyshortcuts={shortcutsEnabled ? ariaKeyShortcutsFor(paletteKeyCombo, isMac) : undefined}
				title="Find entries, sections, franchises, pages and commands"
			>
				<Search size={14} />
				<span>Search…</span>
				{shortcutsEnabled && <KeyCaps keyCaps={keyCapsFor(paletteKeyCombo, isMac)} />}
			</PaletteButton>
		</Wrap>
	);
};

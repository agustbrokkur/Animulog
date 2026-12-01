// components/commandPalette/ShortcutListDialog.tsx
import { useId } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import styled from "styled-components";
import { useModalLayer } from "../../hooks/useModalLayer";
import { SHORTCUT_IDS } from "@animulog/shared";
import { useKeyboardShortcutsEnabled, useShortcutKeys } from "../../hooks/useShortcut";
import { SHORTCUT_PLACE_LABELS, SHORTCUT_PLACES, SHORTCUTS } from "../../types/shortcuts";
import { isMacPlatform, keyCapsFor } from "../../utils/keyboardShortcuts";
import { Actions, Backdrop, Body, CancelButton, Dialog, Header, Title } from "../ui/FormDialog.styles";
import { KeyCaps } from "../ui/KeyCaps";

const PlaceHeading = styled.h3`
	margin-bottom: 6px;
	font-size: var(--font-size-xs);
	font-weight: 700;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	color: var(--text-dim);
`;

const ShortcutRow = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	padding: 5px 0;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const OffNotice = styled.p`
	padding: 10px 12px;
	border-radius: var(--radius);
	background: var(--bg-3);
	border: 1px solid var(--border);
	font-size: var(--font-size-sm);
	color: var(--text-dim);

	a {
		color: var(--color-accent);
	}
`;

// The palette's own keys, which work whether shortcuts are on or not
const PALETTE_KEYS: { keyCaps: string[]; label: string }[] = [
	{ keyCaps: ["↑", "↓"], label: "Move through the results" },
	{ keyCaps: ["Enter"], label: "Open the highlighted result" },
	{ keyCaps: ["Esc"], label: "Close" },
];

/** `?`: every keyboard shortcut, with the keys `useShortcut` matches against (as changed in Settings). */
export const ShortcutListDialog = ({ onClose }: { onClose: () => void }) => {
	const { containerRef, backdropProps } = useModalLayer(onClose);
	const shortcutsEnabled = useKeyboardShortcutsEnabled();
	const shortcutKeys = useShortcutKeys();
	const titleId = useId();
	const isMac = isMacPlatform();

	return createPortal(
		<Backdrop {...backdropProps}>
			<Dialog ref={containerRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} $wide>
				<Header>
					<Title id={titleId}>Keyboard shortcuts</Title>
				</Header>
				<Body>
					{!shortcutsEnabled && (
						<OffNotice>
							Keyboard shortcuts are off. Turn them on in{" "}
							<Link to="/settings" onClick={onClose}>
								Settings
							</Link>
							.
						</OffNotice>
					)}
					{SHORTCUT_PLACES.map((place) => (
						<section key={place}>
							<PlaceHeading>{SHORTCUT_PLACE_LABELS[place]}</PlaceHeading>
							{SHORTCUT_IDS.filter((shortcutId) => SHORTCUTS[shortcutId].place === place).map((shortcutId) => (
								<ShortcutRow key={shortcutId}>
									{SHORTCUTS[shortcutId].label}
									<KeyCaps keyCaps={keyCapsFor(shortcutKeys[shortcutId], isMac)} />
								</ShortcutRow>
							))}
						</section>
					))}
					<section>
						<PlaceHeading>In the command palette</PlaceHeading>
						{PALETTE_KEYS.map((paletteKey) => (
							<ShortcutRow key={paletteKey.label}>
								{paletteKey.label}
								<KeyCaps keyCaps={paletteKey.keyCaps} />
							</ShortcutRow>
						))}
					</section>
				</Body>
				<Actions>
					<CancelButton type="button" onClick={onClose} autoFocus>
						Close
					</CancelButton>
				</Actions>
			</Dialog>
		</Backdrop>,
		document.body,
	);
};

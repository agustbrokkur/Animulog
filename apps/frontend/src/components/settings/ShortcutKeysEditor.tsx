// components/settings/ShortcutKeysEditor.tsx
import { useState, type KeyboardEvent } from "react";
import styled from "styled-components";
import { DEFAULT_SHORTCUT_KEYS, type KeyCombo, resolveShortcutKeys, sameKeyCombo, SHORTCUT_IDS, type ShortcutId, type ShortcutKeys } from "@animulog/shared";
import { SHORTCUTS } from "../../types/shortcuts";
import { isMacPlatform, isModifierKey, keyCapsFor, keyComboFromEvent } from "../../utils/keyboardShortcuts";
import { KeyCaps } from "../ui/KeyCaps";

const List = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
`;

const ShortcutRow = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
	min-height: 36px;
`;

const ShortcutLabel = styled.span`
	flex: 1;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const KeysButton = styled.button<{ $recording: boolean }>`
	display: flex;
	align-items: center;
	justify-content: center;
	min-width: 120px;
	height: 30px;
	padding: 0 10px;
	border-radius: var(--radius);
	border: 1px solid ${({ $recording }) => ($recording ? "var(--color-accent)" : "var(--border)")};
	background: var(--bg-2);
	color: var(--text-dim);
	font-family: inherit;
	font-size: var(--font-size-xs);
	cursor: pointer;

	&:hover {
		border-color: ${({ $recording }) => ($recording ? "var(--color-accent)" : "var(--border-bright)")};
	}
`;

const SmallButton = styled.button`
	height: 30px;
	padding: 0 10px;
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: none;
	color: var(--text-dim);
	font-family: inherit;
	font-size: var(--font-size-xs);
	cursor: pointer;

	&:hover {
		background: var(--bg-4);
	}
`;

// Keeps the rows lined up whether or not a row has a Reset button
const ResetSlot = styled.span`
	display: flex;
	justify-content: flex-end;
	width: 60px;
`;

const Problem = styled.p`
	margin: -2px 0 4px;
	font-size: var(--font-size-xs);
	color: var(--color-brand);
	text-align: right;
`;

const Footer = styled.div`
	display: flex;
	justify-content: flex-end;
	margin-top: 6px;
`;

const lowercaseFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

interface ShortcutKeysEditorProps {
	/** The shortcuts changed so far (`Settings.shortcutKeys`). */
	shortcutKeys: ShortcutKeys;
	onChange: (shortcutKeys: ShortcutKeys) => void;
}

/**
 * One row per shortcut: click its keys, then press new ones. Keys that can't be used (Alt/AltGr, browser
 * Ctrl shortcuts, Enter and the like, or another shortcut's keys) are refused with the reason, and nothing changes.
 */
export const ShortcutKeysEditor = ({ shortcutKeys, onChange }: ShortcutKeysEditorProps) => {
	const resolvedKeys = resolveShortcutKeys(shortcutKeys);
	const isMac = isMacPlatform();
	const [recordingShortcutId, setRecordingShortcutId] = useState<ShortcutId | null>(null);
	const [problem, setProblem] = useState<{ shortcutId: ShortcutId; message: string } | null>(null);

	const saveKeys = (shortcutId: ShortcutId, keyCombo: KeyCombo) => {
		const nextShortcutKeys = { ...shortcutKeys };
		// A shortcut set back to its default keys isn't stored as changed
		if (sameKeyCombo(keyCombo, DEFAULT_SHORTCUT_KEYS[shortcutId])) delete nextShortcutKeys[shortcutId];
		else nextShortcutKeys[shortcutId] = keyCombo;
		onChange(nextShortcutKeys);
	};

	const startRecording = (shortcutId: ShortcutId) => {
		setProblem(null);
		setRecordingShortcutId(recordingShortcutId === shortcutId ? null : shortcutId);
	};

	const handleRecordingKeyDown = (shortcutId: ShortcutId, event: KeyboardEvent<HTMLButtonElement>) => {
		// Tab moves on as usual; leaving the button stops recording
		if (event.key === "Tab") return;
		// Keeps the key from reaching the shortcuts (and the browser) while it's being recorded
		event.preventDefault();
		if (event.key === "Escape") {
			setRecordingShortcutId(null);
			return;
		}
		// Ctrl or Shift on its own: wait for the key that goes with it
		if (isModifierKey(event.key)) return;

		setRecordingShortcutId(null);
		const recorded = keyComboFromEvent(event.nativeEvent);
		if (recorded.problem !== null) {
			setProblem({ shortcutId, message: recorded.problem });
			return;
		}
		const clashingShortcutId = SHORTCUT_IDS.find((otherShortcutId) => otherShortcutId !== shortcutId && sameKeyCombo(resolvedKeys[otherShortcutId], recorded.keyCombo));
		if (clashingShortcutId) {
			setProblem({ shortcutId, message: `${keyCapsFor(recorded.keyCombo, isMac).join("+")} is already used to ${lowercaseFirst(SHORTCUTS[clashingShortcutId].label)}.` });
			return;
		}
		setProblem(null);
		saveKeys(shortcutId, recorded.keyCombo);
	};

	const hasChanges = SHORTCUT_IDS.some((shortcutId) => shortcutKeys[shortcutId] !== undefined);

	return (
		<List>
			{SHORTCUT_IDS.map((shortcutId) => {
				const isRecording = recordingShortcutId === shortcutId;
				const keyCaps = keyCapsFor(resolvedKeys[shortcutId], isMac);
				const isChanged = shortcutKeys[shortcutId] !== undefined;
				const label = SHORTCUTS[shortcutId].label;
				return (
					<div key={shortcutId}>
						<ShortcutRow>
							<ShortcutLabel>{label}</ShortcutLabel>
							<KeysButton
								type="button"
								$recording={isRecording}
								aria-label={isRecording ? `${label}: press the new keys, or Escape to cancel` : `${label}: ${keyCaps.join("+")}. Change`}
								onClick={(event) => {
									// Safari doesn't focus a clicked button, and the keys are read from the focused one
									event.currentTarget.focus();
									startRecording(shortcutId);
								}}
								onKeyDown={isRecording ? (event) => handleRecordingKeyDown(shortcutId, event) : undefined}
								onBlur={() => isRecording && setRecordingShortcutId(null)}
							>
								{isRecording ? "Press keys… (Esc cancels)" : <KeyCaps keyCaps={keyCaps} />}
							</KeysButton>
							<ResetSlot>
								{isChanged && (
									<SmallButton type="button" onClick={() => saveKeys(shortcutId, DEFAULT_SHORTCUT_KEYS[shortcutId])} title={`Back to ${keyCapsFor(DEFAULT_SHORTCUT_KEYS[shortcutId], isMac).join("+")}`}>
										Reset
									</SmallButton>
								)}
							</ResetSlot>
						</ShortcutRow>
						{problem?.shortcutId === shortcutId && <Problem role="alert">{problem.message}</Problem>}
					</div>
				);
			})}
			{hasChanges && (
				<Footer>
					<SmallButton
						type="button"
						onClick={() => {
							setProblem(null);
							onChange({});
						}}
					>
						Reset all to defaults
					</SmallButton>
				</Footer>
			)}
		</List>
	);
};

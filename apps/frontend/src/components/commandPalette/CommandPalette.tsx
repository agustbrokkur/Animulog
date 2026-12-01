// components/commandPalette/CommandPalette.tsx
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import styled from "styled-components";
import { CloudDownload, DatabaseBackup, Folder, Keyboard, Layers, Plus, Search, Tv, type LucideIcon } from "lucide-react";
import { useAnimu } from "../../hooks/useAnime";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { useModalLayer } from "../../hooks/useModalLayer";
import { useKeyboardShortcutsEnabled, useShortcutKeys } from "../../hooks/useShortcut";
import { APP_PAGES } from "../../types/pages";
import { matchesKeyCombo } from "../../utils/keyboardShortcuts";
import { buildPaletteItems, createPaletteSearch, type PaletteCommandId, type PaletteItem } from "../../utils/paletteItems";
import { Backdrop } from "../ui/FormDialog.styles";
import { KeyCaps } from "../ui/KeyCaps";

// Near the top rather than centred, so the box doesn't jump as the result list grows and shrinks
const PaletteBackdrop = styled(Backdrop)`
	align-items: flex-start;
	padding-top: 12vh;
`;

const PaletteBox = styled.div`
	display: flex;
	flex-direction: column;
	width: 100%;
	max-width: 620px;
	max-height: 70vh;
	overflow: hidden;
	background: var(--bg-2);
	border: 1px solid var(--border-bright);
	border-radius: var(--radius-lg);
	box-shadow: var(--shadow-dialog);

	&:focus {
		outline: none;
	}
`;

const SearchRow = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 14px 18px;
	border-bottom: 1px solid var(--border);
`;

const PaletteInput = styled.input`
	flex: 1;
	min-width: 0;
	border: none;
	background: none;
	color: var(--text);
	font-size: var(--font-size-md);
	outline: none;

	&::placeholder {
		color: var(--text-dim);
	}
`;

const Results = styled.div`
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	padding: 6px;
`;

const GroupHeading = styled.div`
	padding: 10px 12px 4px;
	font-size: var(--font-size-xs);
	font-weight: 700;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	color: var(--text-dim);
`;

const Option = styled.div<{ $active: boolean }>`
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 8px 12px;
	border-radius: var(--radius);
	background: ${({ $active }) => ($active ? "var(--bg-4)" : "transparent")};
	color: ${({ $active }) => ($active ? "var(--text)" : "var(--text-dim)")};
	font-size: var(--font-size-sm);
	cursor: pointer;
`;

const OptionLabel = styled.span`
	flex-shrink: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const OptionDetail = styled.span`
	margin-left: auto;
	padding-left: 12px;
	flex-shrink: 0;
	font-size: var(--font-size-xs);
	color: var(--text-dim);
	white-space: nowrap;
`;

const NoResults = styled.div`
	padding: 24px 12px;
	text-align: center;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const Footer = styled.div`
	display: flex;
	gap: 16px;
	padding: 10px 18px;
	border-top: 1px solid var(--border);
	background: var(--bg-3);
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const FooterHint = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 6px;
`;

const COMMAND_ICONS: Record<PaletteCommandId, LucideIcon> = {
	addEntry: Plus,
	fetchMissingSources: CloudDownload,
	backUpNow: DatabaseBackup,
	showShortcuts: Keyboard,
};

const PAGE_ICONS = new Map(APP_PAGES.map((page) => [page.path, page.icon]));

const iconFor = (item: PaletteItem): LucideIcon => {
	if (item.action.type === "command") return COMMAND_ICONS[item.action.commandId];
	if (item.kind === "page" && item.action.type === "navigate") return PAGE_ICONS.get(item.action.path) ?? Folder;
	if (item.kind === "franchise") return Layers;
	if (item.kind === "entry") return Tv;
	return Folder;
};

interface CommandPaletteProps {
	onClose: () => void;
	onRunCommand: (commandId: PaletteCommandId) => void;
}

/** Ctrl+K: finds entries, sections, franchises, pages and commands by typing. Enter runs the highlighted one. */
export const CommandPalette = ({ onClose, onRunCommand }: CommandPaletteProps) => {
	const { containerRef, backdropProps } = useModalLayer(onClose, "palette");
	const { data: library } = useAnimu();
	const { openPanel, closePanel } = useEntryPanel();
	const navigate = useNavigate();
	const shortcutsEnabled = useKeyboardShortcutsEnabled();
	const shortcutKeys = useShortcutKeys();
	const listboxId = useId();
	const resultsRef = useRef<HTMLDivElement>(null);

	const [query, setQuery] = useState("");
	const [highlightedIndex, setHighlightedIndex] = useState(0);

	const search = useMemo(() => createPaletteSearch(buildPaletteItems(library)), [library]);
	const groups = useMemo(() => search(query), [search, query]);
	const resultItems = useMemo(() => groups.flatMap((group) => group.items), [groups]);
	// Where each group's results start in `resultItems`, which the arrow keys move through
	const groupStartIndexes = useMemo(
		() => groups.map((_group, groupIndex) => groups.slice(0, groupIndex).reduce((itemCount, earlierGroup) => itemCount + earlierGroup.items.length, 0)),
		[groups],
	);
	// The library can refresh while the palette is open and leave fewer results than the highlight expects
	const activeIndex = Math.min(highlightedIndex, resultItems.length - 1);
	const optionId = (index: number) => `${listboxId}-option-${index}`;

	// Keeps the highlighted result in view as the arrow keys move it
	useEffect(() => {
		if (activeIndex < 0) return;
		resultsRef.current?.querySelector(`[data-result-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
	}, [activeIndex]);

	const runItem = (item: PaletteItem) => {
		onClose();
		const { action } = item;
		if (action.type === "command") {
			onRunCommand(action.commandId);
		} else if (action.type === "navigate") {
			closePanel();
			navigate(action.path);
		} else {
			openPanel(action.entryId);
		}
	};

	const moveHighlight = (step: number) => {
		if (resultItems.length === 0) return;
		setHighlightedIndex((activeIndex + step + resultItems.length) % resultItems.length);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "ArrowDown") {
			event.preventDefault();
			moveHighlight(1);
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			moveHighlight(-1);
		} else if (event.key === "Enter") {
			event.preventDefault();
			const highlightedItem = resultItems[activeIndex];
			if (highlightedItem) runItem(highlightedItem);
		} else if (shortcutsEnabled && matchesKeyCombo(event.nativeEvent, shortcutKeys.openPalette)) {
			// Its own shortcut (Ctrl+K) again closes it
			event.preventDefault();
			onClose();
		}
	};

	return createPortal(
		<PaletteBackdrop {...backdropProps}>
			<PaletteBox ref={containerRef} role="dialog" aria-modal="true" aria-label="Command palette" tabIndex={-1}>
				<SearchRow>
					<Search size={16} color="var(--text-dimmer)" />
					<PaletteInput
						autoFocus
						role="combobox"
						aria-expanded="true"
						aria-controls={listboxId}
						aria-autocomplete="list"
						aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
						aria-label="Search entries, sections, franchises, pages and commands"
						placeholder="Search entries, sections, franchises, pages and commands…"
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setHighlightedIndex(0);
						}}
						onKeyDown={handleKeyDown}
					/>
				</SearchRow>

				<Results ref={resultsRef} id={listboxId} role="listbox" aria-label="Results">
					{groups.map((group, groupIndex) => {
						const headingId = `${listboxId}-${group.kind}`;
						return (
							<div key={group.kind} role="group" aria-labelledby={headingId}>
								<GroupHeading id={headingId}>{group.label}</GroupHeading>
								{group.items.map((item, positionInGroup) => {
									const itemIndex = groupStartIndexes[groupIndex] + positionInGroup;
									const ItemIcon = iconFor(item);
									return (
										<Option
											key={item.key}
											id={optionId(itemIndex)}
											role="option"
											aria-selected={itemIndex === activeIndex}
											data-result-index={itemIndex}
											$active={itemIndex === activeIndex}
											// Mouse move, not enter: the list scrolling under a still pointer shouldn't take the highlight from the arrow keys
											onMouseMove={() => itemIndex !== activeIndex && setHighlightedIndex(itemIndex)}
											// Keeps focus in the search box
											onMouseDown={(event) => event.preventDefault()}
											onClick={() => runItem(item)}
										>
											<ItemIcon size={15} style={{ flexShrink: 0 }} />
											<OptionLabel>{item.label}</OptionLabel>
											{item.detail && <OptionDetail>{item.detail}</OptionDetail>}
										</Option>
									);
								})}
							</div>
						);
					})}
				</Results>
				{groups.length === 0 && <NoResults>Nothing matches “{query.trim()}”</NoResults>}

				<Footer>
					<FooterHint>
						<KeyCaps keyCaps={["↑", "↓"]} /> to move
					</FooterHint>
					<FooterHint>
						<KeyCaps keyCaps={["Enter"]} /> to open
					</FooterHint>
					<FooterHint>
						<KeyCaps keyCaps={["Esc"]} /> to close
					</FooterHint>
				</Footer>
			</PaletteBox>
		</PaletteBackdrop>,
		document.body,
	);
};

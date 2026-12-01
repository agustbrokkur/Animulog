// components/settings/OverviewShelvesEditor.tsx
import { useState } from "react";
import styled from "styled-components";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { BUILT_IN_SHELVES, type CustomShelf, newCustomShelfId, type OverviewShelf } from "@animulog/shared";
import { MoreMenu, type MoreMenuItem } from "../ui/MoreMenu";
import { SortableItem, SortableList } from "../ui/Sortable";
import { CustomShelfDialog, type CustomShelfDraft } from "./CustomShelfDialog";
import { useConfirm } from "../../hooks/useConfirm";

const List = styled.div`
	display: flex;
	flex-direction: column;
	gap: 6px;
`;

const Row = styled.div<{ $hidden: boolean }>`
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 8px 8px 8px 10px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius);
	opacity: ${({ $hidden }) => ($hidden ? 0.6 : 1)};
`;

const Handle = styled(GripVertical)`
	flex-shrink: 0;
	color: var(--text-dimmer);
`;

const RowText = styled.div`
	display: flex;
	flex-direction: column;
	flex: 1;
	min-width: 0;
`;

const RowTitle = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text);
`;

const RowDescription = styled.span`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const StartToggle = styled.div`
	display: inline-flex;
	flex-shrink: 0;
	padding: 2px;
	border: 1px solid var(--border);
	border-radius: var(--radius);
`;

const StartOption = styled.button<{ $selected: boolean }>`
	padding: 3px 8px;
	border: none;
	border-radius: var(--radius-sm);
	background: ${({ $selected }) => ($selected ? "var(--bg-4)" : "none")};
	color: ${({ $selected }) => ($selected ? "var(--text)" : "var(--text-dim)")};
	font: inherit;
	font-size: var(--font-size-xs);
	font-weight: 600;
	cursor: pointer;
`;

const Switch = styled.button<{ $on: boolean }>`
	position: relative;
	flex-shrink: 0;
	width: 38px;
	height: 22px;
	border-radius: var(--radius-pill);
	border: 1px solid var(--border);
	background: ${({ $on }) => ($on ? "var(--color-brand)" : "var(--bg-4)")};
	cursor: pointer;
	transition: background 150ms;

	&::after {
		content: "";
		position: absolute;
		top: 2px;
		left: ${({ $on }) => ($on ? "18px" : "2px")};
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: var(--text);
		transition: left 150ms;
	}
`;

const AddShelfButton = styled.button`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	align-self: flex-start;
	padding: 7px 12px;
	border: 1px dashed var(--border-bright);
	border-radius: var(--radius);
	background: none;
	color: var(--text);
	font: inherit;
	font-size: var(--font-size-sm);
	font-weight: 600;
	cursor: pointer;

	&:hover {
		background: var(--bg-4);
	}
`;

const titleOf = (shelf: OverviewShelf) => (shelf.kind === "custom" ? shelf.title : BUILT_IN_SHELVES[shelf.id].title);
const descriptionOf = (shelf: OverviewShelf) => (shelf.kind === "custom" ? "Your own shelf, from filters" : BUILT_IN_SHELVES[shelf.id].description);

type DialogState = { mode: "add" } | { mode: "edit"; shelf: CustomShelf };

interface OverviewShelvesEditorProps {
	shelves: OverviewShelf[];
	onChange: (shelves: OverviewShelf[]) => void;
}

/** The Overview's shelves: which show, in what order, how each starts, and custom shelves to add or change. */
export const OverviewShelvesEditor = ({ shelves, onChange }: OverviewShelvesEditorProps) => {
	const [dialog, setDialog] = useState<DialogState | null>(null);
	const { confirm, confirmUI } = useConfirm();

	const updateShelf = (shelfId: string, patch: Partial<OverviewShelf>) =>
		onChange(shelves.map((shelf) => (shelf.id === shelfId ? ({ ...shelf, ...patch } as OverviewShelf) : shelf)));
	const moveShelf = (shelfId: string, newIndex: number) => {
		const currentIndex = shelves.findIndex((shelf) => shelf.id === shelfId);
		const clampedIndex = Math.max(0, Math.min(newIndex, shelves.length - 1));
		if (currentIndex === -1 || clampedIndex === currentIndex) return;
		const reordered = [...shelves];
		const [moved] = reordered.splice(currentIndex, 1);
		reordered.splice(clampedIndex, 0, moved);
		onChange(reordered);
	};
	const deleteShelf = async (shelf: CustomShelf) => {
		const confirmed = await confirm({
			title: "Delete shelf?",
			message: `"${shelf.title}" will be taken off the Overview. Your entries aren't changed.`,
			confirmLabel: "Delete",
			danger: true,
		});
		if (confirmed) onChange(shelves.filter((otherShelf) => otherShelf.id !== shelf.id));
	};
	const saveDraft = (draft: CustomShelfDraft) => {
		if (dialog?.mode === "edit") updateShelf(dialog.shelf.id, draft);
		// A new shelf goes first, where it's easy to see
		else onChange([{ kind: "custom", id: newCustomShelfId(shelves), visible: true, ...draft }, ...shelves]);
		setDialog(null);
	};

	return (
		<>
			<SortableList itemIds={shelves.map((shelf) => shelf.id)} layout="vertical" onMove={moveShelf}>
				<List role="list" aria-label="Overview shelves">
					{shelves.map((shelf, index) => {
						const menuItems: MoreMenuItem[] = [
							...(shelf.kind === "custom" ? [{ label: "Edit", icon: Pencil, onSelect: () => setDialog({ mode: "edit", shelf }) }] : []),
							{ label: "Move up", icon: ArrowUp, onSelect: () => moveShelf(shelf.id, index - 1), disabled: index === 0 },
							{ label: "Move down", icon: ArrowDown, onSelect: () => moveShelf(shelf.id, index + 1), disabled: index === shelves.length - 1 },
							...(shelf.kind === "custom" ? [{ label: "Delete", icon: Trash2, onSelect: () => deleteShelf(shelf), danger: true }] : []),
						];
						return (
							<SortableItem key={shelf.id} itemId={shelf.id}>
								<Row $hidden={!shelf.visible} role="listitem">
									<Handle size={14} aria-hidden="true" />
									<RowText>
										<RowTitle>{titleOf(shelf)}</RowTitle>
										<RowDescription>{descriptionOf(shelf)}</RowDescription>
									</RowText>
									<StartToggle role="group" aria-label={`How ${titleOf(shelf)} starts`}>
										<StartOption
											type="button"
											$selected={!shelf.startRandom}
											aria-pressed={!shelf.startRandom}
											onClick={() => updateShelf(shelf.id, { startRandom: false })}
										>
											Top
										</StartOption>
										<StartOption
											type="button"
											$selected={shelf.startRandom}
											aria-pressed={shelf.startRandom}
											onClick={() => updateShelf(shelf.id, { startRandom: true })}
										>
											Random
										</StartOption>
									</StartToggle>
									<Switch
										type="button"
										role="switch"
										aria-checked={shelf.visible}
										aria-label={`Show ${titleOf(shelf)}`}
										$on={shelf.visible}
										onClick={() => updateShelf(shelf.id, { visible: !shelf.visible })}
									/>
									<MoreMenu label={`Actions for ${titleOf(shelf)}`} items={menuItems} />
								</Row>
							</SortableItem>
						);
					})}
				</List>
			</SortableList>
			<AddShelfButton type="button" onClick={() => setDialog({ mode: "add" })}>
				<Plus size={14} /> Add a shelf
			</AddShelfButton>
			{dialog && <CustomShelfDialog shelf={dialog.mode === "edit" ? dialog.shelf : undefined} onSave={saveDraft} onCancel={() => setDialog(null)} />}
			{confirmUI}
		</>
	);
};

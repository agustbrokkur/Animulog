// EntryRelations.tsx — the "Next up" card and the "Related" list in an entry's panel and page.
import styled from "styled-components";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Plus, X } from "lucide-react";
import {
	type Animu,
	type Entry,
	type EntryId,
	isSamePair,
	nextUpEntryIds,
	RELATION_ROLES,
	relationForRole,
	relationLabel,
	type Relation,
	resolveEntry,
	STATUS_LABELS,
} from "@animulog/shared";
import { useCreateRelation, useDeleteRelation } from "../../hooks/useAnime";
import { STATUS_COLORS } from "../../types/status";
import { FormDialog } from "../ui/FormDialog";
import { EntryPickList } from "../ui/EntryPickList";
import { SelectMenu, type SelectOption } from "../layout/entry/SelectMenu";
import { DateHint, EditLabel, EditRow, FieldLabel, TagChip, TagChips } from "./EntryDetailBody.styles";

const Block = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`;

const HeaderRow = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
`;

const SmallButton = styled.button<{ $large?: boolean }>`
	display: flex;
	align-items: center;
	gap: 4px;
	padding: 4px 10px;
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: none;
	color: var(--text-dim);
	font-family: inherit;
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	font-weight: 600;
	cursor: pointer;

	&:hover {
		border-color: var(--border-bright);
		color: var(--text);
	}
`;

const List = styled.ul`
	display: flex;
	flex-direction: column;
	gap: 4px;
	margin: 0;
	padding: 0;
	list-style: none;
`;

const Row = styled.li`
	display: flex;
	align-items: center;
	gap: 8px;
	border-radius: var(--radius);

	&:hover {
		background: var(--bg-3);
	}
`;

const RowLabel = styled.span<{ $large?: boolean }>`
	flex-shrink: 0;
	width: ${({ $large }) => ($large ? "150px" : "110px")};
	padding-left: 6px;
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	color: var(--text-dim);
`;

const EntryButton = styled.button<{ $large?: boolean }>`
	display: flex;
	align-items: center;
	gap: 10px;
	flex: 1;
	min-width: 0;
	padding: 4px 0;
	border: none;
	background: none;
	color: var(--text-dim);
	font-family: inherit;
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	text-align: left;
	cursor: pointer;

	&:hover {
		color: var(--text);
	}

	> span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
`;

const Thumb = styled.img<{ $size: number }>`
	width: ${({ $size }) => $size}px;
	height: ${({ $size }) => $size}px;
	border-radius: var(--radius-sm);
	object-fit: cover;
	flex-shrink: 0;
`;

const ThumbFallback = styled.span<{ $size: number }>`
	width: ${({ $size }) => $size}px;
	height: ${({ $size }) => $size}px;
	border-radius: var(--radius-sm);
	background: var(--bg-4);
	flex-shrink: 0;
`;

const RemoveButton = styled.button`
	display: flex;
	padding: 6px;
	border: none;
	background: none;
	color: var(--text-dim);
	cursor: pointer;
	opacity: 0;

	${Row}:hover &,
	&:focus-visible {
		opacity: 1;
	}
	&:hover {
		color: var(--color-brand);
	}
`;

const Empty = styled.span<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	color: var(--text-dim);
	font-style: italic;
`;

const NextUpCard = styled.button<{ $large?: boolean }>`
	display: flex;
	align-items: center;
	gap: 12px;
	width: 100%;
	padding: ${({ $large }) => ($large ? "12px 16px" : "10px 12px")};
	border: 1px solid var(--border);
	border-radius: var(--radius);
	background: var(--bg-3);
	color: var(--text);
	font-family: inherit;
	text-align: left;
	cursor: pointer;
	transition: border-color 150ms;

	&:hover {
		border-color: var(--color-group-watching);
	}
`;

const NextUpText = styled.span`
	display: flex;
	flex-direction: column;
	gap: 2px;
	flex: 1;
	min-width: 0;
`;

const NextUpTitle = styled.span<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	font-weight: 600;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const NextUpStatus = styled.span<{ $color: string; $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	color: ${({ $color }) => $color};
`;

const OrLabel = styled.span<{ $large?: boolean }>`
	margin-top: 2px;
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	color: var(--text-dim);
`;

const Cover = ({ entry, size }: { entry: Entry; size: number }) => {
	const { displayCover } = resolveEntry(entry);
	return displayCover ? <Thumb src={displayCover} alt="" $size={size} loading="lazy" decoding="async" /> : <ThumbFallback $size={size} />;
};

type RoleId = `${Relation["kind"]}:${"from" | "to"}`;
/** Alternative and Related read the same from both ends, so both ends share one role. */
const SYMMETRIC_KINDS: readonly Relation["kind"][] = ["alternative", "related"];
const roleIdOf = (role: { kind: Relation["kind"]; inverse: boolean }): RoleId => `${role.kind}:${role.inverse && !SYMMETRIC_KINDS.includes(role.kind) ? "to" : "from"}`;
const ROLE_OPTIONS: SelectOption<RoleId>[] = RELATION_ROLES.map((role) => ({ id: roleIdOf(role), label: role.label }));
const ROLE_ORDER = new Map(RELATION_ROLES.map((role, index) => [roleIdOf(role), index]));
const roleFor = (roleId: RoleId) => RELATION_ROLES.find((role) => roleIdOf(role) === roleId) ?? RELATION_ROLES[0];

type RelatedEntry = { entry: Entry; relation: Relation; inverse: boolean };

interface EntryRelationsProps {
	entry: Entry;
	library: Animu;
	large?: boolean;
	/** Opens another entry: in the side panel, or as its own page on the entry page. */
	onOpenEntry: (entryId: EntryId) => void;
}

export const EntryRelations = ({ entry, library, large, onOpenEntry }: EntryRelationsProps) => {
	const { mutate: createRelation } = useCreateRelation();
	const { mutate: deleteRelation } = useDeleteRelation();
	const [adding, setAdding] = useState(false);

	const [nextUpEntry, ...otherNextUpEntries] = useMemo(() => nextUpEntryIds(entry.id, library).map((nextUpId) => library.entries[nextUpId]), [entry.id, library]);

	const relatedEntries = useMemo((): RelatedEntry[] => {
		const found: RelatedEntry[] = [];
		for (const relation of library.relations) {
			const inverse = relation.to === entry.id;
			if (relation.from !== entry.id && !inverse) continue;
			const otherEntry = library.entries[inverse ? relation.from : relation.to];
			if (otherEntry) found.push({ entry: otherEntry, relation, inverse });
		}
		const airDate = (relatedEntry: RelatedEntry) => relatedEntry.entry.source?.airedFrom ?? Number.POSITIVE_INFINITY;
		const roleOrder = (relatedEntry: RelatedEntry) => ROLE_ORDER.get(roleIdOf({ kind: relatedEntry.relation.kind, inverse: relatedEntry.inverse })) ?? 0;
		return found.sort((relatedEntry, otherRelatedEntry) => roleOrder(relatedEntry) - roleOrder(otherRelatedEntry) || airDate(relatedEntry) - airDate(otherRelatedEntry));
	}, [entry.id, library]);

	const removeRelation = (relatedEntry: RelatedEntry) => {
		const removedRelation = relatedEntry.relation;
		deleteRelation(removedRelation, {
			onSuccess: () =>
				toast(`Removed the relation with "${resolveEntry(relatedEntry.entry).displayTitle}"`, {
					action: { label: "Undo", onClick: () => createRelation(removedRelation) },
				}),
		});
	};

	return (
		<>
			{nextUpEntry && (
				<Block>
					<FieldLabel $large={large}>Next up</FieldLabel>
					<NextUpCard type="button" $large={large} onClick={() => onOpenEntry(nextUpEntry.id)}>
						<Cover entry={nextUpEntry} size={large ? 48 : 40} />
						<NextUpText>
							<NextUpTitle $large={large}>{resolveEntry(nextUpEntry).displayTitle}</NextUpTitle>
							<NextUpStatus $large={large} $color={STATUS_COLORS[nextUpEntry.status]}>
								{STATUS_LABELS[nextUpEntry.status]}
							</NextUpStatus>
						</NextUpText>
						<ArrowRight size={16} />
					</NextUpCard>
					{otherNextUpEntries.length > 0 && (
						<>
							<OrLabel $large={large}>The story branches. You could also continue with:</OrLabel>
							<List>
								{otherNextUpEntries.map((otherEntry) => (
									<Row key={otherEntry.id}>
										<EntryButton type="button" $large={large} onClick={() => onOpenEntry(otherEntry.id)}>
											<Cover entry={otherEntry} size={large ? 32 : 26} />
											<span>{resolveEntry(otherEntry).displayTitle}</span>
										</EntryButton>
										<NextUpStatus $large={large} $color={STATUS_COLORS[otherEntry.status]}>
											{STATUS_LABELS[otherEntry.status]}
										</NextUpStatus>
									</Row>
								))}
							</List>
						</>
					)}
				</Block>
			)}

			<Block>
				<HeaderRow>
					<FieldLabel $large={large}>Related</FieldLabel>
					<SmallButton type="button" $large={large} onClick={() => setAdding(true)}>
						<Plus size={12} /> Add
					</SmallButton>
				</HeaderRow>
				{relatedEntries.length === 0 ? (
					<Empty $large={large}>No related entries yet</Empty>
				) : (
					<List>
						{relatedEntries.map((relatedEntry) => {
							const { displayTitle } = resolveEntry(relatedEntry.entry);
							return (
								<Row key={relatedEntry.entry.id}>
									<RowLabel $large={large}>{relationLabel(relatedEntry.relation.kind, relatedEntry.inverse)}</RowLabel>
									<EntryButton type="button" $large={large} onClick={() => onOpenEntry(relatedEntry.entry.id)}>
										<Cover entry={relatedEntry.entry} size={large ? 32 : 26} />
										<span>{displayTitle}</span>
									</EntryButton>
									<RemoveButton type="button" aria-label={`Remove the relation with ${displayTitle}`} title="Remove relation" onClick={() => removeRelation(relatedEntry)}>
										<X size={14} />
									</RemoveButton>
								</Row>
							);
						})}
					</List>
				)}
			</Block>

			{adding && (
				<AddRelationDialog
					entry={entry}
					library={library}
					onAdd={(relation) => {
						createRelation(relation);
						setAdding(false);
					}}
					onCancel={() => setAdding(false)}
				/>
			)}
		</>
	);
};

interface AddRelationDialogProps {
	entry: Entry;
	library: Animu;
	onAdd: (relation: Relation) => void;
	onCancel: () => void;
}

const AddRelationDialog = ({ entry, library, onAdd, onCancel }: AddRelationDialogProps) => {
	const [roleId, setRoleId] = useState<RoleId>("sequel:from");
	const [pickedEntry, setPickedEntry] = useState<Entry | null>(null);
	const candidateEntries = useMemo(() => Object.values(library.entries).filter((candidate) => candidate.id !== entry.id), [library, entry.id]);

	const replacedRelation = pickedEntry ? library.relations.find((relation) => isSamePair(relation, { from: entry.id, to: pickedEntry.id })) : undefined;
	const { displayTitle } = resolveEntry(entry);

	return (
		<FormDialog
			title="Add Related Entry"
			confirmLabel="Add"
			wide
			submitDisabled={!pickedEntry}
			onSubmit={() => pickedEntry && onAdd(relationForRole(entry.id, roleFor(roleId), pickedEntry.id))}
			onCancel={onCancel}
		>
			<EditRow>
				<EditLabel as="span">Relation</EditLabel>
				<SelectMenu options={ROLE_OPTIONS} selectedId={roleId} onSelect={setRoleId} />
				<DateHint>
					The entry you pick is the {roleFor(roleId).label.toLowerCase()} of {displayTitle}.
				</DateHint>
			</EditRow>
			<EditRow>
				<EditLabel as="span">Entry</EditLabel>
				{pickedEntry && (
					<TagChips>
						<TagChip>
							{resolveEntry(pickedEntry).displayTitle}
							<button type="button" aria-label="Clear the picked entry" onClick={() => setPickedEntry(null)}>
								<X size={11} />
							</button>
						</TagChip>
					</TagChips>
				)}
				{replacedRelation && (
					<DateHint>
						Replaces its current relation ({relationLabel(replacedRelation.kind, replacedRelation.to === entry.id).toLowerCase()}).
					</DateHint>
				)}
				<EntryPickList entries={candidateEntries} onPick={setPickedEntry} />
			</EditRow>
		</FormDialog>
	);
};

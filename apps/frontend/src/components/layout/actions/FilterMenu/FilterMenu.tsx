// components/layout/actions/FilterMenu.tsx
import { createPortal } from "react-dom";
import { Filter } from "lucide-react";
import { type Entry, type EntryFilters, isDateRangeActive, isRangeActive } from "@animulog/shared";
import { useAnchoredPanel } from "../../../../hooks/useAnchoredPanel";
import { FilterFields } from "./FilterFields";
import { Wrap, TriggerButton, Badge, Panel } from "./FilterMenu.styles";

interface FilterMenuProps {
	entries: Entry[];
	filters: EntryFilters;
	onChange: (filters: EntryFilters) => void;
}

/** How many filters are set, for the badge on the button. Each chosen value counts, and each range or switch counts once. */
const countActiveFilters = (filters: EntryFilters): number =>
	filters.mediaTypes.length +
	filters.statuses.length +
	filters.genres.length +
	filters.studios.length +
	filters.tags.length +
	[filters.favoriteOnly, filters.unsectionedOnly, filters.followsWatchedOnly].filter(Boolean).length +
	[filters.episodeRange, filters.scoreRange, filters.communityScoreRange, filters.seenRange].filter(isRangeActive).length +
	[filters.airedRange, filters.startedRange, filters.finishedRange, filters.droppedRange].filter(isDateRangeActive).length;

export const FilterMenu = ({ entries, filters, onChange }: FilterMenuProps) => {
	const { open, setOpen, anchorRef: wrapRef, panelRef, position } = useAnchoredPanel<HTMLDivElement, HTMLDivElement>();
	const activeCount = countActiveFilters(filters);

	return (
		<Wrap ref={wrapRef}>
			<TriggerButton type="button" $active={activeCount > 0} onClick={() => setOpen((isOpen) => !isOpen)}>
				<Filter size={14} />
				Filter
				{activeCount > 0 && <Badge>{activeCount}</Badge>}
			</TriggerButton>

			{open &&
				createPortal(
					<Panel ref={panelRef} style={{ top: position.top, left: position.left }}>
						<FilterFields entries={entries} filters={filters} onChange={onChange} />
					</Panel>,
					document.body,
				)}
		</Wrap>
	);
};

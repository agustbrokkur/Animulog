// components/layout/page/ListToolbar.tsx
import type { ReactNode } from "react";
import styled from "styled-components";
import { Dices, SquareCheck } from "lucide-react";
import { useEntryPanel } from "../../../hooks/useEntryPanel";
import type { EntrySelection } from "../../../hooks/useEntrySelection";
import type { ListControls } from "../../../hooks/useListControls";
import type { Entry } from "@animulog/shared";
import { FilterMenu } from "../actions/FilterMenu/FilterMenu";
import { SearchInput } from "../actions/SearchInput";
import { SortMenu } from "../actions/SortMenu/SortMenu";
import { ToolbarButton } from "../actions/ToolbarButton";
import { ViewModeSwitcher } from "../actions/ViewModeSwitcher";

const ToolbarGroup = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
`;

interface ListToolbarProps {
	listControls: ListControls;
	/** The page's entries before search and filters, which the filter menu builds its options from. */
	filterableEntries: Entry[];
	searchPlaceholder?: string;
	/** Extra buttons after the view switcher, e.g. Add. */
	actions?: ReactNode;
	/** Adds the Select button, which turns on Select mode for bulk actions. */
	selection?: EntrySelection;
}

/** Search, filter and sort, then Select, "Surprise me", the view switcher and any extra buttons. Goes inside `PageHeader`. */
export const ListToolbar = ({ listControls, filterableEntries, searchPlaceholder, actions, selection }: ListToolbarProps) => {
	const { openRandomPick } = useEntryPanel();
	const hasVisibleEntries = listControls.visibleEntries.length > 0;

	return (
		<>
			<ToolbarGroup>
				<SearchInput value={listControls.search} onChange={listControls.setSearch} placeholder={searchPlaceholder} />
				<FilterMenu entries={filterableEntries} filters={listControls.filters} onChange={listControls.setFilters} />
				<SortMenu sort={listControls.sort} onChange={listControls.setSort} />
			</ToolbarGroup>
			<ToolbarGroup>
				{selection && <SelectToggleButton selection={selection} />}
				<ToolbarButton
					icon={Dices}
					label="Surprise me"
					// Picks from what's shown, so search and filters narrow it down
					onClick={() => openRandomPick(listControls.visibleEntries.map((entry) => entry.id))}
					disabled={!hasVisibleEntries}
					title={hasVisibleEntries ? "Open a random entry from this list" : "Nothing to pick from"}
				/>
				<ViewModeSwitcher viewMode={listControls.viewMode} onViewModeChange={listControls.setViewMode} />
				{actions}
			</ToolbarGroup>
		</>
	);
};

/** Turns Select mode on and off. Used by `ListToolbar`, and on its own where a page has no list toolbar. */
export const SelectToggleButton = ({ selection }: { selection: EntrySelection }) => (
	<ToolbarButton
		icon={SquareCheck}
		label="Select"
		pressed={selection.isSelecting}
		onClick={selection.isSelecting ? selection.stop : selection.start}
		title={selection.isSelecting ? "Stop selecting (Esc)" : "Select entries to change several at once"}
	/>
);

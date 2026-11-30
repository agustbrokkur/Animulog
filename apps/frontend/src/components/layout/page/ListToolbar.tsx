// components/layout/page/ListToolbar.tsx
import type { ReactNode } from "react";
import styled from "styled-components";
import type { ListControls } from "../../../hooks/useListControls";
import type { Entry } from "../../../types/entry";
import { FilterMenu } from "../actions/FilterMenu/FilterMenu";
import { SearchInput } from "../actions/SearchInput";
import { SortMenu } from "../actions/SortMenu/SortMenu";
import { ViewModeSwitcher } from "../actions/ViewModeSwitcher";

const ToolbarGroup = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
`;

interface ListToolbarProps {
	listControls: ListControls;
	/** The page's entries before search and filters, which the filter menu builds its options from. */
	filterableEntries: Entry[];
	searchPlaceholder?: string;
	/** Extra buttons after the view switcher, e.g. Add. */
	actions?: ReactNode;
}

/** Search, filter and sort, then the view switcher and any extra buttons. Goes inside `PageHeader`. */
export const ListToolbar = ({ listControls, filterableEntries, searchPlaceholder, actions }: ListToolbarProps) => (
	<>
		<ToolbarGroup>
			<SearchInput value={listControls.search} onChange={listControls.setSearch} placeholder={searchPlaceholder} />
			<FilterMenu entries={filterableEntries} filters={listControls.filters} onChange={listControls.setFilters} />
			<SortMenu sort={listControls.sort} onChange={listControls.setSort} />
		</ToolbarGroup>
		<ToolbarGroup>
			<ViewModeSwitcher viewMode={listControls.viewMode} onViewModeChange={listControls.setViewMode} />
			{actions}
		</ToolbarGroup>
	</>
);

import styled from "styled-components";
import { useSearchParams } from "react-router";
import { BarChart3 } from "lucide-react";
import { useAnimu } from "../hooks/useAnime";
import { EmptyState } from "../components/layout/page/EmptyState";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { OverviewTab } from "../components/statistics/tabs/OverviewTab";
import { BacklogTab } from "../components/statistics/tabs/BacklogTab";
import { TasteTab } from "../components/statistics/tabs/TasteTab";
import { HabitsTab } from "../components/statistics/tabs/HabitsTab";
import { YearsTab } from "../components/statistics/tabs/YearsTab";
import { PHONE_LAYOUT } from "../styles/breakpoints";

const TAB_PARAM = "tab";

const TABS = [
	{ id: "overview", label: "Overview" },
	{ id: "backlog", label: "Backlog" },
	{ id: "taste", label: "Taste" },
	{ id: "habits", label: "Habits" },
	{ id: "years", label: "Years" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const TabList = styled.div`
	display: flex;
	gap: 4px;
	overflow-x: auto;
	margin-bottom: -21px;
`;

const Tab = styled.button<{ $selected: boolean }>`
	flex-shrink: 0;
	padding: 10px 14px;
	border: none;
	border-bottom: 2px solid ${({ $selected }) => ($selected ? "var(--color-brand)" : "transparent")};
	background: none;
	color: ${({ $selected }) => ($selected ? "var(--text)" : "var(--text-dim)")};
	font: inherit;
	font-size: var(--font-size-sm);
	font-weight: 600;
	cursor: pointer;

	&:hover {
		color: var(--text);
	}
`;

const Content = styled.div`
	max-width: 1320px;
	padding: 24px;

	@media ${PHONE_LAYOUT} {
		padding: 16px;
	}
`;

export const StatisticsView = () => {
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const [searchParams, setSearchParams] = useSearchParams();
	const selectedTab: TabId = TABS.find((tab) => tab.id === searchParams.get(TAB_PARAM))?.id ?? "overview";
	const entryCount = animu ? Object.keys(animu.entries).length : 0;

	// Each tab keeps its own settings (year, metric) in the URL; switching tabs starts the new one fresh
	const selectTab = (tabId: TabId) => setSearchParams(tabId === "overview" ? {} : { [TAB_PARAM]: tabId });

	return (
		<PageScroll>
			<PageHeader icon={BarChart3} title="Statistics" count={animu ? entryCount : undefined}>
				<TabList role="tablist" aria-label="Statistics views">
					{TABS.map((tab) => (
						<Tab
							key={tab.id}
							type="button"
							role="tab"
							id={`statistics-tab-${tab.id}`}
							aria-selected={tab.id === selectedTab}
							aria-controls="statistics-tab-panel"
							$selected={tab.id === selectedTab}
							onClick={() => selectTab(tab.id)}
						>
							{tab.label}
						</Tab>
					))}
				</TabList>
			</PageHeader>

			{!animu ? (
				<LibraryLoadState libraryQuery={libraryQuery} />
			) : entryCount === 0 ? (
				<EmptyState title="No entries yet" hint="Add some entries to your library to see your statistics." />
			) : (
				<Content id="statistics-tab-panel" role="tabpanel" aria-labelledby={`statistics-tab-${selectedTab}`}>
					{selectedTab === "overview" && <OverviewTab library={animu} />}
					{selectedTab === "backlog" && <BacklogTab library={animu} />}
					{selectedTab === "taste" && <TasteTab library={animu} />}
					{selectedTab === "habits" && <HabitsTab library={animu} />}
					{selectedTab === "years" && <YearsTab library={animu} />}
				</Content>
			)}
		</PageScroll>
	);
};

// EntryDetailPage.tsx
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { useEpisodeShortcuts } from "../../hooks/useEpisodeShortcuts";
import { usePageSidebar } from "../../hooks/usePageSidebar";
import { type Entry, resolveEntry, type Section } from "@animulog/shared";
import { PageSidebar, SidebarToggle } from "../layout/page/PageSidebar";
import { SidebarLayout } from "../layout/page/PageSidebar.styles";
import { EntryDetailBody } from "./EntryDetailBody";
import { EntryDetailSidebar } from "./EntryDetailSidebar";
import { BackLink, Banner, Container, Main, NarrowDetails, TopRow, Wrap } from "./EntryDetailPage.styles";

const SIDEBAR_LABEL = "Entry details";

interface EntryDetailPageProps {
	entry: Entry;
	sections: Section[];
}

export const EntryDetailPage = ({ entry, sections }: EntryDetailPageProps) => {
	const navigate = useNavigate();
	// Only while nothing covers the page: with the side panel open over it, the panel's entry gets the keys
	useEpisodeShortcuts(entry, "page");
	const sidebar = usePageSidebar("animulog.entryPage.sidebar");

	const { displayCover } = resolveEntry(entry);

	return (
		<Wrap>
			{displayCover && <Banner $src={displayCover} aria-hidden="true" />}
			<Container>
				<SidebarLayout $withSidebar={sidebar.isWideLayout}>
					<Main>
						<TopRow>
							<BackLink to="/anime">
								<ArrowLeft size={14} /> Back to Library
							</BackLink>
							{sidebar.isWideLayout && <SidebarToggle isShown={sidebar.isShown} onToggle={sidebar.toggle} />}
						</TopRow>

						<EntryDetailBody key={entry.id} entry={entry} sections={sections} onDeleted={() => navigate("/anime")} large />

						{!sidebar.isWideLayout && (
							<NarrowDetails aria-label={SIDEBAR_LABEL}>
								<EntryDetailSidebar entry={entry} sections={sections} />
							</NarrowDetails>
						)}
					</Main>

					{sidebar.isShown && (
						<PageSidebar label={SIDEBAR_LABEL}>
							<EntryDetailSidebar entry={entry} sections={sections} />
						</PageSidebar>
					)}
				</SidebarLayout>
			</Container>
		</Wrap>
	);
};

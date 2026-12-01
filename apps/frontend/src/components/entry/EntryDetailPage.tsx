// EntryDetailPage.tsx
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { useEpisodeShortcuts } from "../../hooks/useEpisodeShortcuts";
import { type Entry, resolveEntry, type Section } from "@animulog/shared";
import { EntryDetailBody } from "./EntryDetailBody";
import { BackLink, Banner, Container, Wrap } from "./EntryDetailPage.styles";

interface EntryDetailPageProps {
	entry: Entry;
	sections: Section[];
}

export const EntryDetailPage = ({ entry, sections }: EntryDetailPageProps) => {
	const navigate = useNavigate();
	// Only while nothing covers the page: with the side panel open over it, the panel's entry gets the keys
	useEpisodeShortcuts(entry, "page");

	const { displayCover } = resolveEntry(entry);

	return (
		<Wrap>
			{displayCover && <Banner $src={displayCover} aria-hidden="true" />}
			<Container>
				<BackLink to="/anime">
					<ArrowLeft size={14} /> Back to Library
				</BackLink>

				<EntryDetailBody key={entry.id} entry={entry} sections={sections} onDeleted={() => navigate("/anime")} large />
			</Container>
		</Wrap>
	);
};

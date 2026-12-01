// EntryDetailPage.tsx
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { useAnimu } from "../../hooks/useAnime";
import { useEpisodeShortcuts } from "../../hooks/useEpisodeShortcuts";
import { type Entry, franchiseDisplayOrder, type Section } from "@animulog/shared";
import { EntryDetailBody } from "./EntryDetailBody";
import { EntryGridItem } from "./EntryGridItem";
import { BackLink, Container, FranchiseGrid, FranchiseHeading, FranchiseSection, Wrap } from "./EntryDetailPage.styles";

interface EntryDetailPageProps {
	entry: Entry;
	sections: Section[];
}

export const EntryDetailPage = ({ entry, sections }: EntryDetailPageProps) => {
	const { data: animu } = useAnimu();
	const navigate = useNavigate();
	// Only while nothing covers the page: with the side panel open over it, the panel's entry gets the keys
	useEpisodeShortcuts(entry, "page");

	const franchise = animu ? Object.values(animu.franchises).find((candidate) => candidate.entryIds.includes(entry.id)) : undefined;
	const relatedEntries =
		franchise && animu
			? franchiseDisplayOrder(franchise, animu)
					.filter((memberId) => memberId !== entry.id)
					.map((memberId) => animu.entries[memberId])
					.filter((member): member is Entry => member != null)
			: [];

	return (
		<Wrap>
			<Container>
				<BackLink to="/anime">
					<ArrowLeft size={14} /> Back to Library
				</BackLink>

				<EntryDetailBody key={entry.id} entry={entry} sections={sections} onDeleted={() => navigate("/anime")} large />

				{franchise && relatedEntries.length > 0 && (
					<FranchiseSection>
						<FranchiseHeading>More from {franchise.title}</FranchiseHeading>
						<FranchiseGrid>
							{relatedEntries.map((related) => (
								<EntryGridItem key={related.id} entry={related} sections={sections} />
							))}
						</FranchiseGrid>
					</FranchiseSection>
				)}
			</Container>
		</Wrap>
	);
};

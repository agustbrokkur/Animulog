import { useParams } from "react-router";
import { EntryDetailPage } from "../components/entry/EntryDetailPage";
import { NotFound } from "../components/entry/EntryDetailPage.styles";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { PageScroll } from "../components/layout/page/PageHeader";
import { useAnimu } from "../hooks/useAnime";
import { resolveEntry } from "../types/entry";
import { sortedSections } from "../types/section";

export const EntryView = () => {
	const { animeId } = useParams();
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;

	// Only while there's no library at all: a failed background refresh keeps showing the entry
	if (!animu) {
		return (
			<PageScroll>
				<LibraryLoadState libraryQuery={libraryQuery} />
			</PageScroll>
		);
	}

	const entryById = animeId ? animu.entries[animeId] : undefined;
	const entryByTitle = animeId && !entryById ? Object.values(animu.entries).find((entry) => resolveEntry(entry).displayTitle === animeId) : undefined;
	const entry = entryById ?? entryByTitle ?? null;

	if (!entry) return <NotFound>Entry not found</NotFound>;

	return <EntryDetailPage entry={entry} sections={sortedSections(animu.sections)} />;
};

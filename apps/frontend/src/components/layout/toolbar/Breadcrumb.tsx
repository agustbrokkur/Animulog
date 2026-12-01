import { Link, useLocation, useParams } from "react-router";
import styled from "styled-components";
import { ChevronRight } from "lucide-react";
import { useAnimu } from "../../../hooks/useAnime";
import { asEntryId, asFranchiseId, asSectionId, isManualSection, resolveEntry } from "@animulog/shared";
import { APP_PAGES } from "../../../types/pages";
import { suggestionForEntry } from "../../../utils/franchiseLinks";
import { PHONE_LAYOUT } from "../../../styles/breakpoints";

const Nav = styled.nav`
	display: flex;
	align-items: center;
	gap: 6px;
	flex: 1;
	min-width: 0;
	overflow: hidden;
	font-size: var(--font-size-md);
`;

const Crumb = styled.span`
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;

	/* The earlier crumbs keep their size, so the current one is what gets cut short */
	&:not(:last-child) {
		flex-shrink: 0;
	}

	/* On a phone only the current page fits */
	@media ${PHONE_LAYOUT} {
		&:not(:last-child),
		&:last-child > svg {
			display: none;
		}
	}
`;

const CrumbLink = styled(Link)`
	color: var(--text-dim);
	text-decoration: none;
	white-space: nowrap;
	transition: color 0.1s;

	&:hover {
		color: var(--text);
	}
`;

const CrumbCurrent = styled.span`
	color: var(--text);
	font-weight: 600;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
`;

const Separator = styled(ChevronRight)`
	color: var(--text-dimmer);
	flex-shrink: 0;
`;

// Pages with a fixed path and no parent besides Overview, which is always the first crumb
const PAGE_LABELS = new Map(APP_PAGES.filter((page) => page.path !== "/").map((page) => [page.path, page.label]));

export const Breadcrumb = () => {
	// `entryId` is a suggested franchise page's; `animeId` an entry page's
	const { animeId, sectionId, franchiseId, entryId: suggestionEntryId } = useParams();
	const { pathname } = useLocation();
	const { data: animu } = useAnimu();

	// Ids from the URL; a lookup with one that doesn't exist just finds nothing
	const entryIdFromUrl = animeId ? asEntryId(animeId) : undefined;
	const entryItem = entryIdFromUrl ? animu?.entries[entryIdFromUrl] : undefined;

	const sectionItem = sectionId
		? animu?.sections[asSectionId(sectionId)]
		: entryIdFromUrl
			? // Smart sections are left out: they only show entries that belong somewhere else
				Object.values(animu?.sections ?? {}).find((section) => isManualSection(section) && section.entryIds.includes(entryIdFromUrl))
			: undefined;

	const franchiseItem = franchiseId ? animu?.franchises[asFranchiseId(franchiseId)] : undefined;
	const suggestionItem = suggestionEntryId && animu ? suggestionForEntry(animu, asEntryId(suggestionEntryId)) : undefined;

	const crumbs = [{ label: "Overview", path: "/" }];

	if (entryItem) {
		// An entry outside every section gets no section crumb
		if (sectionItem) crumbs.push({ label: sectionItem.label, path: `/sections/${sectionItem.id}` });
		crumbs.push({ label: resolveEntry(entryItem).displayTitle, path: `/anime/${entryItem.id}` });
	} else if (sectionItem) {
		crumbs.push({ label: sectionItem.label, path: `/sections/${sectionItem.id}` });
	} else if (suggestionItem) {
		crumbs.push({ label: "Franchises", path: "/franchises" });
		crumbs.push({ label: suggestionItem.title, path: pathname });
	} else if (franchiseItem) {
		crumbs.push({ label: "Franchises", path: "/franchises" });
		crumbs.push({ label: franchiseItem.title, path: `/franchises/${franchiseItem.id}` });
	} else {
		const pageLabel = PAGE_LABELS.get(pathname);
		if (pageLabel) crumbs.push({ label: pageLabel, path: pathname });
	}

	return (
		<Nav>
			{crumbs.map((crumb, i) => (
				<Crumb key={crumb.path}>
					{i > 0 && <Separator size={14} />}
					{i === crumbs.length - 1 ? <CrumbCurrent>{crumb.label}</CrumbCurrent> : <CrumbLink to={crumb.path}>{crumb.label}</CrumbLink>}
				</Crumb>
			))}
		</Nav>
	);
};

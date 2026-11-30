import { Link, useLocation, useParams } from "react-router";
import styled from "styled-components";
import { ChevronRight } from "lucide-react";
import { useAnimu } from "../../../hooks/useAnime";
import { asEntryId, asFranchiseId, asSectionId, isManualSection, resolveEntry } from "@animulog/shared";

const Nav = styled.nav`
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
	font-size: 15px;
`;

const Crumb = styled.span`
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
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

// Pages with a fixed path and no parent besides Overview. Labels match the sidebar.
const PAGE_LABELS: Record<string, string> = {
	"/anime": "Library",
	"/favorites": "Favorites",
	"/sections": "Sections",
	"/franchises": "Franchises",
	"/search": "Search",
	"/statistics": "Statistics",
	"/source-manager": "Source Manager",
	"/settings": "Settings",
};

export const Breadcrumb = () => {
	const { animeId, sectionId, franchiseId } = useParams();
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

	const crumbs = [{ label: "Overview", path: "/" }];

	if (entryItem) {
		// An entry outside every section gets no section crumb
		if (sectionItem) crumbs.push({ label: sectionItem.label, path: `/sections/${sectionItem.id}` });
		crumbs.push({ label: resolveEntry(entryItem).displayTitle, path: `/anime/${entryItem.id}` });
	} else if (sectionItem) {
		crumbs.push({ label: sectionItem.label, path: `/sections/${sectionItem.id}` });
	} else if (franchiseItem) {
		crumbs.push({ label: "Franchises", path: "/franchises" });
		crumbs.push({ label: franchiseItem.title, path: `/franchises/${franchiseItem.id}` });
	} else if (PAGE_LABELS[pathname]) {
		crumbs.push({ label: PAGE_LABELS[pathname], path: pathname });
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

import styled from "styled-components";
import { useMemo, useState } from "react";
import { GROUP_TYPE_LABELS, GROUP_TYPES, type GroupType, isManualSection, isSmartSection, sortedSections } from "@animulog/shared";
import { GROUP_ICONS, GROUP_COLOR_VARS } from "../../../types/groupType";
import { useAnimu } from "../../../hooks/useAnime";
import { sectionEntryIds } from "../../../utils/sectionMembership";
import { SmartBadge } from "../../section/SmartBadge";
import { ChevronDown, FolderCog, FolderOpen, Library, LayoutDashboard, Star } from "lucide-react";
import { SidebarNavLink } from "./SidebarNavLink";

interface SidebarSection {
	name: string;
	type: GroupType;
	count: number;
	path: string;
	isSmart: boolean;
}

const COLLAPSED_GROUPS_STORAGE_KEY = "animulog.sidebar.collapsedGroups";

const readCollapsedGroups = (): GroupType[] => {
	try {
		const stored: unknown = JSON.parse(localStorage.getItem(COLLAPSED_GROUPS_STORAGE_KEY) ?? "[]");
		return Array.isArray(stored) ? stored.filter((groupType): groupType is GroupType => (GROUP_TYPES as readonly unknown[]).includes(groupType)) : [];
	} catch {
		return [];
	}
};

/** Which section groups are folded away. Remembered in this browser, so the sidebar stays how it was left. */
const useCollapsedGroups = () => {
	const [collapsedGroups, setCollapsedGroups] = useState<GroupType[]>(readCollapsedGroups);
	const toggleGroup = (groupType: GroupType) => {
		const nextCollapsedGroups = collapsedGroups.includes(groupType) ? collapsedGroups.filter((collapsed) => collapsed !== groupType) : [...collapsedGroups, groupType];
		setCollapsedGroups(nextCollapsedGroups);
		localStorage.setItem(COLLAPSED_GROUPS_STORAGE_KEY, JSON.stringify(nextCollapsedGroups));
	};
	return { collapsedGroups, toggleGroup };
};

const Body = styled.div`
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	padding: 4px 8px 12px;
	display: flex;
	flex-direction: column;
	gap: 14px;
`;

const NavGroup = styled.nav`
	flex-shrink: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
`;

const GroupBlock = styled.div`
	flex-shrink: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
`;

const GroupHeader = styled.button`
	display: flex;
	align-items: center;
	gap: 8px;
	width: 100%;
	padding: 6px 10px;
	border: none;
	border-radius: var(--radius);
	background: none;
	font-family: inherit;
	font-size: var(--font-size-xs);
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.06em;
	color: var(--text-dim);
	cursor: pointer;
	transition:
		background 150ms,
		color 150ms;

	&:hover {
		color: var(--text);
		background: var(--bg-3);
	}
`;

const GroupLabel = styled.span`
	flex: 1;
	text-align: start;
`;

const GroupCount = styled.span`
	font-variant-numeric: tabular-nums;
	font-weight: 600;
	letter-spacing: 0;
`;

const Chevron = styled(ChevronDown)<{ $collapsed: boolean }>`
	flex-shrink: 0;
	transition: transform 150ms;
	transform: rotate(${({ $collapsed }) => ($collapsed ? "-90deg" : "0deg")});
`;

const Dot = styled.span<{ $color: string }>`
	width: 6px;
	height: 6px;
	margin: 0 4px 0 5px;
	border-radius: 50%;
	flex-shrink: 0;
	background: ${({ $color }) => $color};
`;

const SectionName = styled.span`
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const SectionCount = styled.span`
	font-size: var(--font-size-xs);
	font-variant-numeric: tabular-nums;
	color: var(--text-dim);
`;

export const SidebarBody = () => {
	const { data: animu } = useAnimu();
	const { collapsedGroups, toggleGroup } = useCollapsedGroups();

	const sidebarSections = useMemo<SidebarSection[]>(() => {
		if (!animu) return [];

		return sortedSections(animu.sections).map((section) => ({
			name: section.label,
			type: section.group,
			count: sectionEntryIds(section, animu).length,
			path: `/sections/${section.id}`,
			isSmart: isSmartSection(section),
		}));
	}, [animu]);

	// Manual sections only: each entry is in at most one, so every entry is counted once. A smart section's
	// entries are counted in the manual sections that hold them, whatever group the smart section is in.
	const groupEntryCounts = useMemo(() => {
		const counts = new Map<GroupType, number>(GROUP_TYPES.map((groupType) => [groupType, 0]));
		for (const section of Object.values(animu?.sections ?? {})) {
			if (isManualSection(section)) counts.set(section.group, (counts.get(section.group) ?? 0) + section.entryIds.length);
		}
		return counts;
	}, [animu]);

	return (
		<Body>
			<NavGroup aria-label="Library">
				<SidebarNavLink to="/" end>
					<LayoutDashboard size={16} />
					<span>Overview</span>
				</SidebarNavLink>
				<SidebarNavLink to="/anime" end>
					<Library size={16} />
					<span>Library</span>
				</SidebarNavLink>
				<SidebarNavLink to="/favorites">
					<Star size={16} />
					<span>Favorites</span>
				</SidebarNavLink>
				<SidebarNavLink to="/sections" end>
					<FolderCog size={16} />
					<span>Sections</span>
				</SidebarNavLink>
				<SidebarNavLink to="/franchises" end>
					<FolderOpen size={16} />
					<span>Franchises</span>
				</SidebarNavLink>
			</NavGroup>

			{GROUP_TYPES.map((groupType) => {
				const Icon = GROUP_ICONS[groupType];
				const color = GROUP_COLOR_VARS[groupType];
				const groupSections = sidebarSections.filter((section) => section.type === groupType);
				const isCollapsed = collapsedGroups.includes(groupType);
				const listId = `sidebar-group-${groupType}`;
				if (groupSections.length === 0) return null;

				return (
					<GroupBlock key={groupType}>
						<GroupHeader type="button" aria-expanded={!isCollapsed} aria-controls={listId} onClick={() => toggleGroup(groupType)}>
							<Icon size={14} color={color} />
							<GroupLabel>{GROUP_TYPE_LABELS[groupType]}</GroupLabel>
							<GroupCount>{groupEntryCounts.get(groupType) ?? 0}</GroupCount>
							<Chevron size={14} $collapsed={isCollapsed} />
						</GroupHeader>

						{!isCollapsed && (
							<NavGroup id={listId} aria-label={GROUP_TYPE_LABELS[groupType]}>
								{groupSections.map((section) => (
									<SidebarNavLink key={section.path} to={section.path} title={section.name}>
										<Dot $color={color} aria-hidden="true" />
										<SectionName>{section.name}</SectionName>
										{section.isSmart && <SmartBadge iconOnly />}
										<SectionCount>{section.count}</SectionCount>
									</SidebarNavLink>
								))}
							</NavGroup>
						)}
					</GroupBlock>
				);
			})}
		</Body>
	);
};

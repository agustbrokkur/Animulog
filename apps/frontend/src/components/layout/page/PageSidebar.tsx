// components/layout/page/PageSidebar.tsx
// A page's side column of details (the entry and franchise pages), which can be hidden and shown again.
import type { ReactNode } from "react";
import styled from "styled-components";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { ToolbarButton } from "../actions/ToolbarButton";

const Aside = styled.aside`
	display: flex;
	flex-direction: column;
	gap: 12px;
	min-width: 0;
`;

interface PageSidebarProps {
	/** What the column holds, e.g. "Entry details", for screen readers. */
	label: string;
	children: ReactNode;
}

export const PageSidebar = ({ label, children }: PageSidebarProps) => <Aside aria-label={label}>{children}</Aside>;

/** One width for both labels, so the button doesn't shift when its label changes. */
const FixedWidth = styled.span`
	display: inline-flex;

	> button {
		min-width: 136px;
		justify-content: center;
	}
`;

interface SidebarToggleProps {
	isShown: boolean;
	onToggle: () => void;
}

/** Hides or shows the side column. It stays in the same place in the page's header either way, so it never moves. */
export const SidebarToggle = ({ isShown, onToggle }: SidebarToggleProps) => (
	<FixedWidth>
		<ToolbarButton
			icon={isShown ? PanelRightClose : PanelRightOpen}
			label={isShown ? "Hide details" : "Show details"}
			title={isShown ? "Hide the column of details on the right" : "Show the column of details on the right"}
			onClick={onToggle}
		/>
	</FixedWidth>
);

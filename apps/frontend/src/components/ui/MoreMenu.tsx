// components/ui/MoreMenu.tsx
import { createPortal } from "react-dom";
import styled from "styled-components";
import { Ellipsis, type LucideIcon } from "lucide-react";
import { useAnchoredPanel } from "../../hooks/useAnchoredPanel";
import { Option, OptionContent, Panel, Wrap } from "../layout/entry/SelectMenu.styles";

export interface MoreMenuItem {
	label: string;
	icon: LucideIcon;
	onSelect: () => void;
	/** A destructive action, e.g. Delete: shown in the danger colour. */
	danger?: boolean;
	disabled?: boolean;
}

const MoreButton = styled.button`
	display: flex;
	align-items: center;
	justify-content: center;
	width: 32px;
	height: 32px;
	flex-shrink: 0;
	border: none;
	border-radius: var(--radius);
	background: none;
	color: var(--text-dim);
	cursor: pointer;
	transition:
		background 100ms,
		color 100ms;

	&:hover,
	&[aria-expanded="true"] {
		background: var(--bg-4);
		color: var(--text);
	}
`;

const MenuItem = styled(Option)<{ $danger?: boolean }>`
	${({ $danger }) => ($danger ? "color: var(--color-danger);" : "")}

	&:hover {
		${({ $danger }) => ($danger ? "color: var(--color-danger); background: var(--color-danger-dim);" : "")}
	}

	&:disabled {
		opacity: 0.45;
		cursor: default;
	}
`;

interface MoreMenuProps {
	/** What the menu is for, read out to screen readers, e.g. "Actions for To Watch". */
	label: string;
	items: MoreMenuItem[];
}

/** A "⋯" button that opens a short list of actions. Keeps rarely used and destructive actions out of the way. */
export const MoreMenu = ({ label, items }: MoreMenuProps) => {
	const { open, setOpen, anchorRef, panelRef, position } = useAnchoredPanel<HTMLDivElement, HTMLDivElement>();

	return (
		<Wrap ref={anchorRef}>
			<MoreButton type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((isOpen) => !isOpen)}>
				<Ellipsis size={18} />
			</MoreButton>

			{open &&
				createPortal(
					<Panel ref={panelRef} role="menu" aria-label={label} style={{ top: position.top, left: position.left }}>
						{items.map((item) => {
							const ItemIcon = item.icon;
							return (
								<MenuItem
									key={item.label}
									type="button"
									role="menuitem"
									$checked={false}
									$danger={item.danger}
									disabled={item.disabled}
									onClick={() => {
										setOpen(false);
										item.onSelect();
									}}
								>
									<OptionContent>
										<ItemIcon size={14} />
										{item.label}
									</OptionContent>
								</MenuItem>
							);
						})}
					</Panel>,
					document.body,
				)}
		</Wrap>
	);
};

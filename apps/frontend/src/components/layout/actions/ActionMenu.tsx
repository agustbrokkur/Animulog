// components/layout/actions/ActionMenu.tsx
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { useAnchoredPanel } from "../../../hooks/useAnchoredPanel";
import { Dot, Option, OptionContent, Panel, Wrap } from "../entry/SelectMenu.styles";
import { ToolbarButton } from "./ToolbarButton";

export interface ActionMenuOption<OptionId extends string> {
	id: OptionId;
	label: string;
	icon?: LucideIcon;
	color?: string;
}

interface ActionMenuProps<OptionId extends string> {
	icon: LucideIcon;
	label: string;
	options: ActionMenuOption<OptionId>[];
	onPick: (optionId: OptionId) => void;
	disabled?: boolean;
}

/**
 * A toolbar button that opens a list of choices, each of which does something (e.g. "Set status" → Watched).
 * Unlike `SelectMenu`, it has no current value to show.
 */
export const ActionMenu = <OptionId extends string,>({ icon, label, options, onPick, disabled }: ActionMenuProps<OptionId>) => {
	const { open, setOpen, anchorRef, panelRef, position } = useAnchoredPanel<HTMLDivElement, HTMLDivElement>();

	return (
		<Wrap ref={anchorRef}>
			<ToolbarButton icon={icon} label={label} disabled={disabled} onClick={() => setOpen((isOpen) => !isOpen)} />

			{open &&
				createPortal(
					<Panel ref={panelRef} role="menu" aria-label={label} style={{ top: position.top, left: position.left }}>
						{options.map((option) => {
							const OptionIcon = option.icon;
							return (
								<Option
									key={option.id}
									type="button"
									role="menuitem"
									$checked={false}
									onClick={() => {
										onPick(option.id);
										setOpen(false);
									}}
								>
									<OptionContent>
										{OptionIcon ? <OptionIcon size={12} color={option.color} /> : option.color && <Dot $color={option.color} />}
										{option.label}
									</OptionContent>
								</Option>
							);
						})}
					</Panel>,
					document.body,
				)}
		</Wrap>
	);
};

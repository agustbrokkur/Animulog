import { type Status, STATUS_LABELS, STATUSES } from "@animulog/shared";
import { STATUS_COLORS } from "../../../types/status";
import { SelectMenu, type SelectOption } from "./SelectMenu";

const OPTIONS: SelectOption<Status>[] = STATUSES.map((status) => ({
	id: status,
	label: STATUS_LABELS[status],
	color: STATUS_COLORS[status],
}));

interface StatusMenuProps {
	status: Status;
	onChange: (status: Status) => void;
	transparent?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export const StatusMenu = ({ status, onChange, transparent, onOpenChange }: StatusMenuProps) => (
	<SelectMenu options={OPTIONS} selectedId={status} onSelect={onChange} transparent={transparent} onOpenChange={onOpenChange} label="Status" />
);

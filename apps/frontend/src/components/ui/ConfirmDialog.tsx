// ConfirmDialog.tsx
import { useId } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert } from "lucide-react";
import { useModalLayer } from "../../hooks/useModalLayer";
import { Actions, Backdrop, CancelButton, ConfirmButton, DangerIcon, Dialog, Header, Message, Title } from "./ConfirmDialog.styles";

interface ConfirmDialogProps {
	title: string;
	message?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	danger?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}

export const ConfirmDialog = ({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = true, onConfirm, onCancel }: ConfirmDialogProps) => {
	const { containerRef, backdropProps } = useModalLayer(onCancel);
	const titleId = useId();
	const messageId = useId();

	return createPortal(
		<Backdrop {...backdropProps}>
			<Dialog
				ref={containerRef}
				role="alertdialog"
				aria-modal="true"
				aria-labelledby={titleId}
				aria-describedby={message ? messageId : undefined}
				tabIndex={-1}
				onClick={(event) => event.stopPropagation()}
			>
				<Header>
					{danger && (
						<DangerIcon>
							<TriangleAlert size={18} />
						</DangerIcon>
					)}
					<Title id={titleId}>{title}</Title>
				</Header>
				{message && <Message id={messageId}>{message}</Message>}
				<Actions>
					<CancelButton onClick={onCancel}>{cancelLabel}</CancelButton>
					<ConfirmButton $danger={danger} onClick={onConfirm} autoFocus>
						{confirmLabel}
					</ConfirmButton>
				</Actions>
			</Dialog>
		</Backdrop>,
		document.body,
	);
};

import styled from "styled-components";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Settings as SettingsIcon, Download, Upload, X } from "lucide-react";
import { useSettings, useUpdateSettings, useBackups, useCreateBackup, useDeleteBackup, useRestoreBackup, usePreviewImport, useCommitImport } from "../hooks/useSettings";
import { downloadBackup, exportLog } from "../services/settingsService";
import { BACKUP_KIND_LABELS, type BackupInfo, type BackupKind, type ImportRow, type Settings, withOverviewShelfDefaults } from "@animulog/shared";
import { StatusMenu } from "../components/layout/entry/StatusMenu";
import { SortMenu } from "../components/layout/actions/SortMenu/SortMenu";
import { ViewModeSwitcher } from "../components/layout/actions/ViewModeSwitcher";
import { ShortcutKeysEditor } from "../components/settings/ShortcutKeysEditor";
import { ActionButton, Input } from "../components/entry/EntryDetailBody.styles";
import { useConfirm } from "../hooks/useConfirm";
import { showErrorToast } from "../utils/showErrorToast";
import { downloadTextFile } from "../utils/downloadTextFile";
import { useLocation } from "react-router";
import { OverviewShelvesEditor } from "../components/settings/OverviewShelvesEditor";

const Wrap = styled.div`
	overflow-y: auto;
`;

const Header = styled.div`
	display: flex;
	flex-direction: column;
	gap: 18px;
	padding: 28px 24px 20px;
	border-bottom: 1px solid var(--border);
`;

const PageHeader = styled.h1`
	display: flex;
	align-items: center;
	gap: 12px;
	font-family: var(--font-display);
	font-size: var(--font-size-display);
	font-weight: 400;
	letter-spacing: 0.03em;
	line-height: 1;
	color: var(--text);
`;

const Container = styled.div`
	display: flex;
	flex-direction: column;
	gap: 24px;
	padding: 20px 24px 24px;
	max-width: 720px;
`;

const Section = styled.section`
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 20px;
	background: var(--bg-3);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
`;

const SectionTitle = styled.h2`
	font-size: var(--font-size-sm);
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: var(--text);
`;

const Row = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
`;

const FieldGroup = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
`;

const FieldLabel = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text-dim);
`;

const FieldHint = styled.span`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const ControlRow = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
`;

const ToggleButton = styled.button<{ $on: boolean }>`
	position: relative;
	width: 38px;
	height: 22px;
	flex-shrink: 0;
	border-radius: var(--radius-pill);
	border: 1px solid var(--border);
	background: ${({ $on }) => ($on ? "var(--color-brand)" : "var(--bg-4)")};
	cursor: pointer;
	transition: background 150ms;

	&::after {
		content: "";
		position: absolute;
		top: 2px;
		left: ${({ $on }) => ($on ? "18px" : "2px")};
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: var(--text);
		transition: left 150ms;
	}
`;

const IntervalInput = styled(Input)`
	width: 64px;
	text-align: center;
`;

const BackupList = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`;

const BackupRow = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 10px 12px;
	border-radius: var(--radius);
	background: var(--bg-2);
	border: 1px solid var(--border);
`;

const BackupMeta = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
`;

const BackupName = styled.span`
	font-family: var(--font-mono);
	font-size: var(--font-size-sm);
	color: var(--text);
`;

const BackupDetails = styled.span`
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const BACKUP_KIND_COLORS: Record<BackupKind, { text: string; background: string }> = {
	auto: { text: "var(--color-accent)", background: "var(--color-accent-dim)" },
	manual: { text: "var(--text-dim)", background: "var(--bg-4)" },
	safety: { text: "var(--color-gold)", background: "var(--color-gold-dim)" },
};

const BackupKindTag = styled.span<{ $kind: BackupKind }>`
	font-size: var(--font-size-xs);
	font-weight: 700;
	padding: 2px 8px;
	border-radius: var(--radius-pill);
	color: ${({ $kind }) => BACKUP_KIND_COLORS[$kind].text};
	background: ${({ $kind }) => BACKUP_KIND_COLORS[$kind].background};
`;

const HiddenFileInput = styled.input`
	display: none;
`;

const PreviewTable = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
	max-height: 420px;
	overflow-y: auto;
`;

const PreviewRow = styled.div`
	display: grid;
	grid-template-columns: 28px 2fr 130px 70px 2fr 84px auto;
	gap: 8px;
	align-items: center;
	padding: 8px;
	border-radius: var(--radius);
	background: var(--bg-2);
	border: 1px solid var(--border);
`;

// Server errors name rows by this number, so it's shown on each row.
const PreviewRowNumber = styled.span`
	font-size: var(--font-size-xs);
	font-family: var(--font-mono);
	color: var(--text-dim);
	text-align: right;
`;

type MatchKind = "update" | "new" | "duplicate";

const MATCH_TAG_LABELS: Record<MatchKind, string> = { update: "Update", new: "New", duplicate: "Duplicate" };
const MATCH_TAG_COLORS: Record<MatchKind, { text: string; background: string }> = {
	update: { text: "var(--color-accent)", background: "var(--color-accent-dim)" },
	new: { text: "var(--color-brand)", background: "var(--color-brand-dim)" },
	duplicate: { text: "var(--color-gold)", background: "var(--color-gold-dim)" },
};

const MatchTag = styled.span<{ $matchKind: MatchKind }>`
	font-size: var(--font-size-xs);
	font-weight: 700;
	text-align: center;
	padding: 4px 6px;
	border-radius: var(--radius-pill);
	color: ${({ $matchKind }) => MATCH_TAG_COLORS[$matchKind].text};
	background: ${({ $matchKind }) => MATCH_TAG_COLORS[$matchKind].background};
`;

const normalizedTitle = (title: string) => title.trim().toLowerCase();

/** How many preview rows share each title (case-insensitive). Recounted on every render, since titles can be edited. */
const countRowsByTitle = (rows: ImportRow[]): Map<string, number> => {
	const rowCountsByTitle = new Map<string, number>();
	for (const row of rows) {
		const titleKey = normalizedTitle(row.title);
		rowCountsByTitle.set(titleKey, (rowCountsByTitle.get(titleKey) ?? 0) + 1);
	}
	return rowCountsByTitle;
};

interface SettingsNumberInputProps {
	savedValue: number;
	minimum: number;
	disabled?: boolean;
	onCommit: (newValue: number) => void;
}

// A number field that keeps what you type locally and only saves on blur or Enter
const SettingsNumberInput = ({ savedValue, minimum, disabled, onCommit }: SettingsNumberInputProps) => {
	const [draftText, setDraftText] = useState(String(savedValue));
	const [isEditing, setIsEditing] = useState(false);

	const commitDraft = () => {
		setIsEditing(false);
		const parsedValue = Number(draftText);
		const isValidWholeNumber = draftText.trim() !== "" && Number.isInteger(parsedValue) && parsedValue >= minimum;

		if (!isValidWholeNumber) {
			showErrorToast(new Error(`Enter a whole number of at least ${minimum}`));
			return; // the field falls back to the saved value
		}
		if (parsedValue !== savedValue) onCommit(parsedValue);
	};

	return (
		<IntervalInput
			type="number"
			min={minimum}
			step={1}
			disabled={disabled}
			value={isEditing ? draftText : String(savedValue)}
			onFocus={() => {
				setDraftText(String(savedValue));
				setIsEditing(true);
			}}
			onChange={(changeEvent) => setDraftText(changeEvent.target.value)}
			onBlur={commitDraft}
			onKeyDown={(keyEvent) => {
				if (keyEvent.key === "Enter") keyEvent.currentTarget.blur();
			}}
		/>
	);
};

const patchSettings = (settings: Settings, patch: Partial<Settings>): Settings => ({ ...settings, ...patch });

export const SettingsView = () => {
	const { data: settings } = useSettings();
	const { mutate: updateSettings } = useUpdateSettings();
	const { data: backups } = useBackups();
	const { mutate: createBackup, isPending: isBackingUp } = useCreateBackup();
	const { mutate: restoreBackup } = useRestoreBackup();
	const { mutate: deleteBackup } = useDeleteBackup();
	const { mutateAsync: previewImport, isPending: isPreviewing } = usePreviewImport();
	const { mutate: commitImport, isPending: isCommitting } = useCommitImport();
	const { confirm, confirmUI } = useConfirm();

	const [previewRows, setPreviewRows] = useState<ImportRow[] | null>(null);
	const { hash } = useLocation();
	const settingsLoaded = settings !== undefined;
	// A link to a part of the page (e.g. #overview-shelves from the Overview) scrolls to it once it's shown
	useEffect(() => {
		if (settingsLoaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
	}, [hash, settingsLoaded]);
	const fileInputRef = useRef<HTMLInputElement>(null);

	if (!settings) return null;

	const applyPatch = (patch: Partial<Settings>) => updateSettings(patchSettings(settings, patch));

	const handleExport = async () => {
		try {
			downloadTextFile(await exportLog(), "animulog-export.txt");
		} catch (error) {
			showErrorToast(error);
		}
	};

	const handleFileSelected = async (changeEvent: ChangeEvent<HTMLInputElement>) => {
		const selectedFile = changeEvent.target.files?.[0];
		changeEvent.target.value = "";
		if (!selectedFile) return;

		let fileText: string;
		try {
			fileText = await selectedFile.text();
		} catch (error) {
			showErrorToast(error);
			return;
		}

		// A failed preview is already toasted by the global MutationCache handler.
		previewImport(fileText, { onSuccess: (rows) => setPreviewRows(rows) });
	};

	const updatePreviewRow = (index: number, patch: Partial<ImportRow>) => {
		setPreviewRows((rows) => rows?.map((row, i) => (i === index ? { ...row, ...patch } : row)) ?? rows);
	};

	const removePreviewRow = (removedIndex: number) => {
		setPreviewRows((rows) => rows?.filter((_row, rowIndex) => rowIndex !== removedIndex) ?? rows);
	};

	const rowCountsByTitle = previewRows ? countRowsByTitle(previewRows) : new Map<string, number>();
	const isDuplicateRow = (row: ImportRow) => (rowCountsByTitle.get(normalizedTitle(row.title)) ?? 0) > 1;
	const duplicateRowCount = previewRows?.filter(isDuplicateRow).length ?? 0;
	const matchKindOf = (row: ImportRow): MatchKind => (isDuplicateRow(row) ? "duplicate" : row.matchedEntryId ? "update" : "new");

	const handleCommit = () => {
		if (!previewRows) return;
		commitImport(previewRows, { onSuccess: () => setPreviewRows(null) });
	};

	const handleRestore = async (backup: BackupInfo) => {
		const ok = await confirm({
			title: "Restore backup?",
			message: `This replaces your current library with "${backup.filename}". A safety backup of the current state is taken first.`,
			confirmLabel: "Restore",
			danger: true,
		});
		if (ok) restoreBackup(backup.filename);
	};

	const handleDownloadBackup = async (backup: BackupInfo) => {
		try {
			downloadTextFile(await downloadBackup(backup.filename), backup.filename, "application/json");
		} catch (error) {
			showErrorToast(error);
		}
	};

	const handleDeleteBackup = async (backup: BackupInfo) => {
		const ok = await confirm({
			title: "Delete backup?",
			message: `"${backup.filename}" will be deleted for good.`,
			confirmLabel: "Delete",
			danger: true,
		});
		if (ok) deleteBackup(backup.filename);
	};

	return (
		<Wrap>
			<Header>
				<PageHeader>
					<SettingsIcon size={24} />
					Settings
				</PageHeader>
			</Header>

			<Container>
				<Section>
					<SectionTitle>Library Defaults</SectionTitle>
					<Row>
						<FieldLabel>Default status for new entries</FieldLabel>
						<StatusMenu status={settings.defaultEntryStatus} onChange={(status) => applyPatch({ defaultEntryStatus: status })} />
					</Row>
					<Row>
						<FieldLabel>Default sort</FieldLabel>
						<SortMenu sort={settings.defaultSort} onChange={(sort) => applyPatch({ defaultSort: sort })} />
					</Row>
					<Row>
						<FieldLabel>Default view mode</FieldLabel>
						<ViewModeSwitcher viewMode={settings.defaultViewMode} onViewModeChange={(viewMode) => applyPatch({ defaultViewMode: viewMode })} />
					</Row>
				</Section>

				<Section id="overview-shelves" aria-labelledby="overview-shelves-title">
					<SectionTitle id="overview-shelves-title">Overview Shelves</SectionTitle>
					<FieldHint>
						The rows of covers on the Overview, top to bottom. Drag to reorder, switch off to hide, and choose whether each starts on its top entries or a random pick. Add your
						own from any filters.
					</FieldHint>
					<OverviewShelvesEditor shelves={withOverviewShelfDefaults(settings.overviewShelves)} onChange={(overviewShelves) => applyPatch({ overviewShelves })} />
				</Section>

				<Section>
					<SectionTitle>Keyboard</SectionTitle>
					<Row>
						<FieldGroup>
							<FieldLabel>Keyboard shortcuts</FieldLabel>
							<FieldHint>
								To change a shortcut, click its keys below and press new ones. Off turns them all off; the search button in the top bar opens the command palette either way.
							</FieldHint>
						</FieldGroup>
						<ToggleButton
							role="switch"
							aria-checked={settings.keyboardShortcuts}
							aria-label="Keyboard shortcuts"
							$on={settings.keyboardShortcuts}
							onClick={() => applyPatch({ keyboardShortcuts: !settings.keyboardShortcuts })}
						/>
					</Row>
					<ShortcutKeysEditor shortcutKeys={settings.shortcutKeys} onChange={(shortcutKeys) => applyPatch({ shortcutKeys })} />
				</Section>

				<Section>
					<SectionTitle>Source Fetching</SectionTitle>
					<Row>
						<FieldGroup>
							<FieldLabel>AniList requests per minute</FieldLabel>
							<FieldHint>
								Throttles both manual search and batch source fetching. AniList's normal limit is 90/min, currently degraded to 30/min — keep this under that.
							</FieldHint>
						</FieldGroup>
						<ControlRow>
							<SettingsNumberInput
								minimum={1}
								savedValue={settings.anilistRequestsPerMinute}
								onCommit={(requestsPerMinute) => applyPatch({ anilistRequestsPerMinute: requestsPerMinute })}
							/>
							<FieldHint>req/min</FieldHint>
						</ControlRow>
					</Row>
				</Section>

				<Section>
					<SectionTitle>Backups</SectionTitle>
					<Row>
						<FieldGroup>
							<FieldLabel>Auto-backup</FieldLabel>
							<FieldHint>Checked hourly; creates a backup once the interval below has elapsed.</FieldHint>
						</FieldGroup>
						<ControlRow>
							<SettingsNumberInput
								minimum={1}
								disabled={!settings.autoBackup.enabled}
								savedValue={settings.autoBackup.intervalHours}
								onCommit={(intervalHours) => applyPatch({ autoBackup: { ...settings.autoBackup, intervalHours } })}
							/>
							<FieldHint>hours</FieldHint>
							<ToggleButton
								$on={settings.autoBackup.enabled}
								onClick={() => applyPatch({ autoBackup: { ...settings.autoBackup, enabled: !settings.autoBackup.enabled } })}
							/>
						</ControlRow>
					</Row>
					<Row>
						<FieldGroup>
							<FieldLabel>Automatic backups to keep</FieldLabel>
							<FieldHint>Older automatic backups are deleted. Manual and safety backups are only deleted by you.</FieldHint>
						</FieldGroup>
						<ControlRow>
							<SettingsNumberInput
								minimum={1}
								disabled={!settings.autoBackup.enabled}
								savedValue={settings.autoBackup.keepCount}
								onCommit={(keepCount) => applyPatch({ autoBackup: { ...settings.autoBackup, keepCount } })}
							/>
							<FieldHint>backups</FieldHint>
						</ControlRow>
					</Row>

					<ControlRow>
						<ActionButton onClick={() => createBackup()} disabled={isBackingUp}>
							Back up now
						</ActionButton>
					</ControlRow>

					<BackupList>
						{backups?.length === 0 && <FieldHint>No backups yet.</FieldHint>}
						{backups?.map((backup) => (
							<BackupRow key={backup.filename}>
								<BackupMeta>
									<BackupName>{backup.filename}</BackupName>
									<BackupDetails>
										<BackupKindTag $kind={backup.kind}>{BACKUP_KIND_LABELS[backup.kind]}</BackupKindTag>
										{new Date(backup.createdAt).toLocaleString()} · {(backup.sizeBytes / 1024).toFixed(1)} KB
									</BackupDetails>
								</BackupMeta>
								<ControlRow>
									<ActionButton onClick={() => handleDownloadBackup(backup)}>Download</ActionButton>
									<ActionButton onClick={() => handleRestore(backup)}>Restore</ActionButton>
									<ActionButton $danger onClick={() => handleDeleteBackup(backup)}>
										Delete
									</ActionButton>
								</ControlRow>
							</BackupRow>
						))}
					</BackupList>
				</Section>

				<Section>
					<SectionTitle>Import / Export</SectionTitle>
					<FieldHint>
						A lightweight, human-readable text log — title, status, media type, progress, note and favorite only. For full-fidelity restore, use a backup above instead.
					</FieldHint>

					<ControlRow>
						<ActionButton onClick={handleExport}>
							<Download size={13} /> Export library
						</ActionButton>
						<ActionButton onClick={() => fileInputRef.current?.click()} disabled={isPreviewing}>
							<Upload size={13} /> Import from file
						</ActionButton>
						<HiddenFileInput ref={fileInputRef} type="file" accept=".txt,text/plain" onChange={handleFileSelected} />
					</ControlRow>

					{isPreviewing && <FieldHint>Parsing…</FieldHint>}

					{previewRows && (
						<>
							<FieldHint>
								{previewRows.length} rows parsed — review before committing. "Update" rows match an existing entry by title; "New" rows will be created.
							</FieldHint>
							{duplicateRowCount > 0 && (
								<FieldHint>
									{duplicateRowCount} rows share a title with another row. Remove the extras, or they'll be imported more than once.
								</FieldHint>
							)}
							<PreviewTable>
								{previewRows.map((row, index) => (
									<PreviewRow key={index}>
										<PreviewRowNumber>{index + 1}</PreviewRowNumber>
										<Input value={row.title} aria-label={`Row ${index + 1} title`} onChange={(e) => updatePreviewRow(index, { title: e.target.value })} />
										<StatusMenu status={row.status} onChange={(status) => updatePreviewRow(index, { status })} />
										<Input
											type="number"
											value={row.progress ?? ""}
											onChange={(e) => updatePreviewRow(index, { progress: e.target.value === "" ? null : Number(e.target.value) })}
										/>
										<Input value={row.note ?? ""} placeholder="Note" onChange={(e) => updatePreviewRow(index, { note: e.target.value || null })} />
										<MatchTag $matchKind={matchKindOf(row)}>{MATCH_TAG_LABELS[matchKindOf(row)]}</MatchTag>
										<ActionButton $danger aria-label={`Remove row ${index + 1}`} title="Remove this row" onClick={() => removePreviewRow(index)}>
											<X size={13} />
										</ActionButton>
									</PreviewRow>
								))}
							</PreviewTable>
							<ControlRow>
								<ActionButton onClick={handleCommit} disabled={isCommitting || previewRows.length === 0}>
									Commit {previewRows.length} rows
								</ActionButton>
								<ActionButton onClick={() => setPreviewRows(null)}>Cancel</ActionButton>
							</ControlRow>
						</>
					)}
				</Section>
			</Container>

			{confirmUI}
		</Wrap>
	);
};

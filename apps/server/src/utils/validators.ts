import {
	BUILT_IN_SHELF_IDS,
	CUSTOM_SHELF_ID_PATTERN,
	MAX_OVERVIEW_SHELVES,
	MAX_SHELF_TITLE_LENGTH,
	type CreateSection,
	type EditableEntryField,
	type EditableTimestampField,
	type EntryFilters,
	type EntrySource,
	GROUP_TYPES,
	type GroupType,
	MEDIA_TYPES,
	type MediaType,
	RELATION_KINDS,
	type RelationKind,
	type Settings,
	shortcutKeysProblem,
	type SmartSectionRule,
	SORT_KEYS,
	type SortKey,
	type Status,
	STATUSES,
	type UpdateFranchise,
	type UpdateSection,
	VIEW_MODES,
} from "@animulog/shared";
import type { ImportRow } from "@animulog/shared";

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
	return typeof value === "object" && value !== null && !Array.isArray(value);
};

export const isValidId = (value: unknown): boolean => {
	return typeof value === "string" && value.length > 0;
};

export const isValidIdArray = (value: unknown): boolean => {
	return Array.isArray(value) && value.every(isValidId);
};

export const isValidString = (value: unknown): value is string => {
	return typeof value === "string" && value.trim().length > 0;
};

export const isValidStringArray = (value: unknown): boolean => {
	return Array.isArray(value) && value.every((item) => typeof item === "string");
};

// null counts as valid (no URL set).
export const isValidUrl = (url: unknown): boolean => {
	if (url === null) return true;
	if (typeof url !== "string") return false;
	try {
		new URL(url);
		return true;
	} catch {
		return false;
	}
};

export const isValidNumber = (value: unknown): boolean => {
	return typeof value === "number" && Number.isFinite(value) && value >= 0;
};

export const isValidOptionalNumber = (value: unknown): boolean => {
	return value === null || isValidNumber(value);
};

// Epoch milliseconds, or null. Dates before 1970 are negative, so unlike isValidOptionalNumber this allows them.
export const isValidOptionalTimestamp = (value: unknown): boolean => {
	return value === null || (typeof value === "number" && Number.isFinite(value));
};

export const isValidWholeNumber = (value: unknown): boolean => {
	return typeof value === "number" && Number.isInteger(value) && value >= 0;
};

export const isValidOptionalWholeNumber = (value: unknown): boolean => {
	return value === null || isValidWholeNumber(value);
};

// Personal rating, null (unrated), or 1-10
export const isValidOptionalScore = (value: unknown): boolean => {
	return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 10);
};

export const validateSectionEntries = (sectionEntryList: string[]): string | null => {
	if (!isValidIdArray(sectionEntryList)) {
		return "Invalid section entry list";
	}
	return null;
};

const validateSectionDetails = (section: unknown): string | null => {
	if (!isPlainObject(section)) {
		return "Invalid section";
	}
	if (!isValidString(section.label)) {
		return "Invalid section label";
	}
	if (section.description !== null && typeof section.description !== "string") {
		return "Invalid section description";
	}
	if (!GROUP_TYPES.includes(section.group as GroupType)) {
		return "Invalid group type";
	}
	return null;
};

/** PUT /sections/:id. `filter` and `sort` come as a pair; whether the section is smart is checked by the route. */
export const validateUpdateSection = (section: UpdateSection): string | null => {
	const detailsMessage = validateSectionDetails(section);
	if (detailsMessage !== null) {
		return detailsMessage;
	}
	if (section.filter === undefined && section.sort === undefined) {
		return null;
	}
	return validateSmartSectionRule(section);
};

export const validateCreateSection = (section: CreateSection): string | null => {
	const detailsMessage = validateSectionDetails(section);
	if (detailsMessage !== null) {
		return detailsMessage;
	}
	if (section.kind === "manual") {
		return null;
	}
	if (section.kind === "smart") {
		return validateSmartSectionRule(section);
	}
	return "Invalid section kind";
};

const validateSmartSectionRule = (rule: Partial<SmartSectionRule>): string | null => {
	const filterMessage = validateEntryFilters(rule.filter);
	if (filterMessage !== null) {
		return filterMessage;
	}
	if (!isPlainObject(rule.sort)) {
		return "Invalid sort";
	}
	if (!SORT_KEYS.includes(rule.sort.key as SortKey)) {
		return "Invalid sort key";
	}
	if (rule.sort.key === "custom") {
		return "A smart section can't use custom order; pick another sort";
	}
	if (rule.sort.direction !== "asc" && rule.sort.direction !== "desc") {
		return "Invalid sort direction";
	}
	return null;
};

const hasExactKeys = (value: Record<string, unknown>, expectedKeys: string[]): boolean => {
	const keys = Object.keys(value);
	return keys.length === expectedKeys.length && expectedKeys.every((key) => Object.hasOwn(value, key));
};

const isValidNumberRange = (range: unknown): boolean => {
	if (!isPlainObject(range) || !hasExactKeys(range, ["min", "max"])) return false;
	if (!isValidOptionalNumber(range.min) || !isValidOptionalNumber(range.max)) return false;
	return range.min === null || range.max === null || (range.min as number) <= (range.max as number);
};

const isValidDateRange = (range: unknown): boolean => {
	if (!isPlainObject(range) || !hasExactKeys(range, ["from", "to"])) return false;
	if (!isValidOptionalNumber(range.from) || !isValidOptionalNumber(range.to)) return false;
	return range.from === null || range.to === null || (range.from as number) <= (range.to as number);
};

// One check per filter field. A smart section's filter must have exactly these fields, so nothing else gets stored.
const FILTER_FIELD_CHECKS: Record<keyof EntryFilters, (value: unknown) => boolean> = {
	mediaTypes: (value) => Array.isArray(value) && value.every((mediaType) => MEDIA_TYPES.includes(mediaType)),
	statuses: (value) => Array.isArray(value) && value.every((status) => STATUSES.includes(status)),
	genres: isValidStringArray,
	studios: isValidStringArray,
	tags: isValidStringArray,
	favoriteOnly: (value) => typeof value === "boolean",
	unsectionedOnly: (value) => typeof value === "boolean",
	followsWatchedOnly: (value) => typeof value === "boolean",
	episodeRange: isValidNumberRange,
	scoreRange: isValidNumberRange,
	communityScoreRange: isValidNumberRange,
	seenRange: isValidNumberRange,
	airedRange: isValidDateRange,
	startedRange: isValidDateRange,
	finishedRange: isValidDateRange,
	droppedRange: isValidDateRange,
};

export const validateEntryFilters = (filter: unknown): string | null => {
	if (!isPlainObject(filter)) {
		return "Invalid filter";
	}
	const unknownFieldName = Object.keys(filter).find((fieldName) => !Object.hasOwn(FILTER_FIELD_CHECKS, fieldName));
	if (unknownFieldName !== undefined) {
		return `Unknown filter field "${unknownFieldName}"`;
	}
	for (const [fieldName, isValid] of Object.entries(FILTER_FIELD_CHECKS)) {
		if (!isValid(filter[fieldName])) {
			return `Invalid filter field "${fieldName}"`;
		}
	}
	return null;
};

export const validateFranchiseEntries = (franchiseEntryList: string[]): string | null => {
	if (!isValidIdArray(franchiseEntryList)) {
		return "Invalid franchise entry list";
	}
	return null;
};

/** POST /franchises. Whether the entries exist is checked by the route. */
export const validateCreateFranchise = (franchise: unknown): string | null => {
	if (!isPlainObject(franchise)) {
		return "Invalid franchise";
	}
	if (!isValidString(franchise.title)) {
		return "Invalid franchise title";
	}
	if (!isValidIdArray(franchise.entryIds) || (franchise.entryIds as string[]).length === 0) {
		return "A franchise needs at least one entry";
	}
	return null;
};

/** POST /relations. Whether the entries exist is checked by the route. */
export const validateRelation = (relation: unknown): string | null => {
	if (!isPlainObject(relation)) {
		return "Invalid relation";
	}
	if (!isValidId(relation.from) || !isValidId(relation.to)) {
		return "Invalid relation entry ids";
	}
	if (relation.from === relation.to) {
		return "An entry can't be related to itself";
	}
	if (!RELATION_KINDS.includes(relation.kind as RelationKind)) {
		return "Invalid relation kind";
	}
	return null;
};

/** POST /franchises/suggestions/dismiss. */
export const validateDismissedSuggestion = (body: unknown): string | null => {
	if (!isPlainObject(body) || !isValidIdArray(body.entryIds) || (body.entryIds as string[]).length === 0) {
		return "Invalid suggestion entry list";
	}
	return null;
};

export const validateUpdateFranchise = (franchise: UpdateFranchise): string | null => {
	if (!franchise || typeof franchise !== "object" || Array.isArray(franchise)) {
		return "Invalid franchise";
	}
	if (!isValidString(franchise.title)) {
		return "Invalid franchise title";
	}
	if (!isValidUrl(franchise.coverUrl)) {
		return "Invalid coverUrl";
	}
	return null;
};

export const validateCreateEntry = (entry: unknown): string | null => {
	if (!isPlainObject(entry)) {
		return "Invalid entry";
	}

	for (const fieldName of Object.keys(ENTRY_FIELD_CHECKS) as EditableEntryField[]) {
		// status may be left out on create, the route then uses the default from Settings
		if (fieldName === "status" && entry.status === undefined) continue;
		if (!ENTRY_FIELD_CHECKS[fieldName](entry[fieldName])) {
			return `Invalid ${fieldName}`;
		}
	}
	// An AniList match picked while adding the entry
	if (entry.source !== undefined && entry.source !== null) {
		const sourceMessage = validateEntrySource(entry.source as EntrySource);
		if (sourceMessage !== null) return sourceMessage;
	}
	return null;
};

export const validateSettings = (settings: Settings): string | null => {
	if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
		return "Invalid settings";
	}
	if (!STATUSES.includes(settings.defaultEntryStatus)) {
		return "Invalid defaultEntryStatus";
	}
	if (!settings.defaultSort || typeof settings.defaultSort !== "object") {
		return "Invalid defaultSort";
	}
	if (!SORT_KEYS.includes(settings.defaultSort.key)) {
		return "Invalid defaultSort.key";
	}
	if (settings.defaultSort.direction !== "asc" && settings.defaultSort.direction !== "desc") {
		return "Invalid defaultSort.direction";
	}
	if (!VIEW_MODES.includes(settings.defaultViewMode)) {
		return "Invalid defaultViewMode";
	}
	if (!settings.autoBackup || typeof settings.autoBackup !== "object") {
		return "Invalid autoBackup";
	}
	if (typeof settings.autoBackup.enabled !== "boolean") {
		return "Invalid autoBackup.enabled";
	}
	if (!Number.isFinite(settings.autoBackup.intervalHours) || settings.autoBackup.intervalHours <= 0) {
		return "Invalid autoBackup.intervalHours";
	}
	if (!isValidWholeNumber(settings.autoBackup.keepCount) || settings.autoBackup.keepCount < 1) {
		return "Invalid autoBackup.keepCount";
	}
	if (!Number.isFinite(settings.anilistRequestsPerMinute) || settings.anilistRequestsPerMinute <= 0) {
		return "Invalid anilistRequestsPerMinute";
	}
	if (typeof settings.keyboardShortcuts !== "boolean") {
		return "Invalid keyboardShortcuts";
	}
	return shortcutKeysProblem(settings.shortcutKeys) ?? overviewShelvesProblem(settings.overviewShelves);
};

/** What's wrong with an Overview shelf list, or null. Every built-in shelf may appear at most once, and ids are unique. */
export const overviewShelvesProblem = (shelves: unknown): string | null => {
	if (!Array.isArray(shelves) || shelves.length > MAX_OVERVIEW_SHELVES) return "Invalid overviewShelves";
	const seenIds = new Set<string>();
	for (const shelf of shelves) {
		if (!isPlainObject(shelf) || typeof shelf.visible !== "boolean" || typeof shelf.startRandom !== "boolean" || typeof shelf.id !== "string") return "Invalid Overview shelf";
		if (seenIds.has(shelf.id)) return `Overview shelf "${shelf.id}" is listed twice`;
		seenIds.add(shelf.id);
		if (shelf.kind === "builtIn") {
			if (!hasExactKeys(shelf, ["kind", "id", "visible", "startRandom"]) || !(BUILT_IN_SHELF_IDS as readonly string[]).includes(shelf.id)) return "Invalid built-in Overview shelf";
		} else if (shelf.kind === "custom") {
			if (!hasExactKeys(shelf, ["kind", "id", "title", "filter", "sort", "visible", "startRandom"]) || !CUSTOM_SHELF_ID_PATTERN.test(shelf.id)) return "Invalid custom Overview shelf";
			if (typeof shelf.title !== "string" || shelf.title.trim() === "" || shelf.title.length > MAX_SHELF_TITLE_LENGTH) return "Invalid Overview shelf title";
			const filterProblem = validateEntryFilters(shelf.filter);
			if (filterProblem) return filterProblem;
			const sort = shelf.sort;
			if (!isPlainObject(sort) || !SORT_KEYS.includes(sort.key as SortKey) || sort.key === "custom" || (sort.direction !== "asc" && sort.direction !== "desc")) return "Invalid Overview shelf sort";
		} else {
			return "Invalid Overview shelf";
		}
	}
	return null;
};

export const validateEntrySource = (entrySource: EntrySource): string | null => {
	if (!isPlainObject(entrySource)) {
		return "Invalid source";
	}
	if (entrySource.provider !== "mal" && entrySource.provider !== "anilist" && entrySource.provider !== "legacy") {
		return "Invalid provider";
	}
	if (!isValidString(entrySource.externalId)) {
		return "Invalid externalId";
	}
	if (!isValidNumber(entrySource.fetchedAt)) {
		return "Invalid fetchedAt";
	}
	if (!isValidString(entrySource.englishTitle)) {
		return "Invalid English Title";
	}
	if (typeof entrySource.japaneseTitle !== "string") {
		return "Invalid Japanese Title";
	}
	if (typeof entrySource.synopsis !== "string") {
		return "Invalid Synopsis";
	}
	if (!isValidStringArray(entrySource.studios)) {
		return "Invalid studios list";
	}
	if (!isValidStringArray(entrySource.genres)) {
		return "Invalid genres list";
	}
	if (!isValidUrl(entrySource.coverUrl)) {
		return "Invalid coverUrl";
	}
	if (!isValidOptionalNumber(entrySource.totalEpisodes)) {
		return "Invalid totalEpisodes";
	}
	if (!isValidOptionalNumber(entrySource.communityRating)) {
		return "Invalid communityRating";
	}
	if (!isValidOptionalTimestamp(entrySource.airedFrom)) {
		return "Invalid airedFrom";
	}
	if (!isValidOptionalTimestamp(entrySource.airedTo)) {
		return "Invalid airedTo";
	}
	// Optional: sources fetched before these fields existed don't have them
	if (entrySource.episodeDuration !== undefined && !isValidOptionalNumber(entrySource.episodeDuration)) {
		return "Invalid episodeDuration";
	}
	if (entrySource.relations !== undefined && !isValidSourceRelations(entrySource.relations)) {
		return "Invalid relations";
	}
	if (entrySource.format !== undefined && entrySource.format !== null && typeof entrySource.format !== "string") {
		return "Invalid format";
	}

	return null;
};

const isValidSourceRelations = (relations: unknown): boolean =>
	Array.isArray(relations) && relations.every((relation) => isPlainObject(relation) && isValidString(relation.externalId) && isValidString(relation.relationType));

/** Checks the body of POST /entries/bulk: a non-empty list of entry ids and one known action with a valid value. */
export const validateBulkEntryRequest = (body: unknown): string | null => {
	if (!isPlainObject(body)) return "Invalid request";
	if (!Array.isArray(body.entryIds) || body.entryIds.length === 0 || !isValidIdArray(body.entryIds)) return "entryIds must be a non-empty list of entry ids";

	const { action } = body;
	if (!isPlainObject(action)) return "Invalid action";
	switch (action.type) {
		case "move":
			return isValidId(action.targetSectionId) ? null : "Invalid target section id";
		case "setStatus":
			return ENTRY_FIELD_CHECKS.status(action.status) ? null : "Invalid status";
		case "setMediaType":
			return ENTRY_FIELD_CHECKS.mediaType(action.mediaType) ? null : "Invalid media type";
		case "setFavorite":
			return ENTRY_FIELD_CHECKS.favorite(action.favorite) ? null : "Invalid favorite";
		case "delete":
			return null;
		default:
			return "Unknown action";
	}
};

export const validateEntryPatch = (patch: unknown): string | null => {
	if (!isPlainObject(patch)) return "Invalid entry patch";

	for (const [fieldName, value] of Object.entries(patch)) {
		if (fieldName === "timestamps") {
			const timestampsMessage = validateTimestampsPatch(value);
			if (timestampsMessage !== null) return timestampsMessage;
		} else if (!isEditableEntryField(fieldName)) {
			return `Unknown field "${fieldName}"`;
		} else if (!ENTRY_FIELD_CHECKS[fieldName](value)) {
			return `Invalid ${fieldName}`;
		}
	}
	return null;
};

const validateTimestampsPatch = (timestampsPatch: unknown): string | null => {
	if (!isPlainObject(timestampsPatch)) return "Invalid timestamps";

	for (const [fieldName, value] of Object.entries(timestampsPatch)) {
		if (!isEditableTimestampField(fieldName)) return `Unknown field "timestamps.${fieldName}"`;
		if (!TIMESTAMP_FIELD_CHECKS[fieldName](value)) return `Invalid "timestamps.${fieldName}"`;
	}
	return null;
};

// The allowed-fields list for entries
// A key that isn't here can't be saved through the API.
const ENTRY_FIELD_CHECKS: Record<EditableEntryField, (value: unknown) => boolean> = {
	title: isValidString,
	mediaType: (value) => MEDIA_TYPES.includes(value as MediaType),
	status: (value) => STATUSES.includes(value as Status),
	favorite: (value) => typeof value === "boolean",
	note: (value) => value === null || isValidString(value),
	score: isValidOptionalScore,
	progress: isValidOptionalWholeNumber,
	coverOverride: isValidUrl,
	totalEpisodesOverride: isValidOptionalWholeNumber,
	tags: isValidStringArray,
};

const TIMESTAMP_FIELD_CHECKS: Record<EditableTimestampField, (value: unknown) => boolean> = {
	added: isValidNumber,
	firstStarted: isValidOptionalNumber,
	lastStarted: isValidOptionalNumber,
	firstFinished: isValidOptionalNumber,
	lastFinished: isValidOptionalNumber,
	finishedCount: isValidWholeNumber,
	lastDropped: isValidOptionalNumber,
};

const isEditableEntryField = (fieldName: string): fieldName is EditableEntryField => {
	return Object.hasOwn(ENTRY_FIELD_CHECKS, fieldName);
};

const isEditableTimestampField = (fieldName: string): fieldName is EditableTimestampField => {
	return Object.hasOwn(TIMESTAMP_FIELD_CHECKS, fieldName);
};

// The checks for one import row, in the order its problems are reported.
const IMPORT_ROW_CHECKS: [fieldName: keyof ImportRow, isValid: (value: unknown) => boolean][] = [
	["title", isValidString],
	["status", (value) => STATUSES.includes(value as Status)],
	["mediaType", (value) => MEDIA_TYPES.includes(value as MediaType)],
	["progress", isValidOptionalWholeNumber],
	["totalEpisodesOverride", isValidOptionalWholeNumber],
	["note", (value) => value === null || typeof value === "string"],
	["favorite", (value) => typeof value === "boolean"],
	["matchedEntryId", (value) => value === null || isValidId(value)],
];

/**
 * Checks the rows sent to POST /import/commit. Returns null when all are valid, otherwise one message
 * naming every bad row by its 1-based number in the preview (and its title, when it has one).
 * `entryExists` catches a row matched to an entry that was deleted after the preview.
 */
export const validateImportRows = (rows: unknown, entryExists: (entryId: string) => boolean): string | null => {
	if (!Array.isArray(rows)) return "Invalid import rows";

	const rowProblems: string[] = [];
	rows.forEach((row: unknown, rowIndex) => {
		const rowName = isPlainObject(row) && isValidString(row.title) ? `row ${rowIndex + 1} ("${row.title}")` : `row ${rowIndex + 1}`;
		if (!isPlainObject(row)) {
			rowProblems.push(`${rowName}: not a row`);
			return;
		}

		const invalidFieldNames = IMPORT_ROW_CHECKS.filter(([fieldName, isValid]) => !isValid(row[fieldName])).map(([fieldName]) => fieldName);
		if (invalidFieldNames.length > 0) {
			rowProblems.push(`${rowName}: invalid ${invalidFieldNames.join(", ")}`);
		} else if (typeof row.matchedEntryId === "string" && !entryExists(row.matchedEntryId)) {
			rowProblems.push(`${rowName}: the entry it updates no longer exists`);
		}
	});

	return rowProblems.length > 0 ? `Some import rows are invalid. ${rowProblems.join("; ")}` : null;
};

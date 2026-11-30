// Generating new ids is server-only (it needs crypto); the id types and helpers are in @animulog/shared.
import type { EntryId, FranchiseId, SectionId } from "@animulog/shared";

// No I, L, O, U — avoids visual confusion with 1/0.
const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const randomSuffix = (length = 16): string => {
	const randomBytes = new Uint8Array(length);
	crypto.getRandomValues(randomBytes);

	let suffix = "";
	for (const randomByte of randomBytes) {
		// 32 divides 256 evenly, so `& 31` stays uniform; `%` would not for a non-power-of-two alphabet.
		suffix += CROCKFORD_ALPHABET[randomByte & 31];
	}
	return suffix;
};

// 80 bits of entropy per id makes a collision practically impossible, but this is a cheap safety net.
const uniqueId = <IdType extends string>(prefix: string, existingIds?: Iterable<string>): IdType => {
	const takenIds = existingIds ? new Set(existingIds) : null;
	let newId: string;
	do {
		newId = `${prefix}${randomSuffix()}`;
	} while (takenIds?.has(newId));
	return newId as IdType;
};

export const newEntryId = (existingIds?: Iterable<string>): EntryId => uniqueId<EntryId>("ent_", existingIds);
export const newSectionId = (existingIds?: Iterable<string>): SectionId => uniqueId<SectionId>("sec_", existingIds);
export const newFranchiseId = (existingIds?: Iterable<string>): FranchiseId => uniqueId<FranchiseId>("fr_", existingIds);

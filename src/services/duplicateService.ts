import { duplicateLinkSchema, type DuplicateLink } from '../schemas/duplicate';
import type { ArtifactDraft } from '../schemas/intake';
import { useIntakeStore } from '../store/intakeStore';
import { getVaultStore } from './vaultService';
import type { VaultStore } from './vaultStore';

let duplicateCounter = 0;

export function createDuplicateLinkId(now = Date.now()): string {
  duplicateCounter += 1;
  return `dup_${now.toString(36)}_${duplicateCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export interface RecordDuplicateInput {
  existingId: string;
  duplicate: ArtifactDraft;
  createdAt?: string;
}

/**
 * Persists a blocked duplicate attempt and links it to the saved source
 * record, so both file names stay visible across restarts.
 */
export async function recordDuplicateAttempt(
  input: RecordDuplicateInput,
  deps: { vault?: VaultStore | null } = {},
): Promise<DuplicateLink | null> {
  const createdAt = input.createdAt ?? new Date().toISOString();
  const parsed = duplicateLinkSchema.safeParse({
    id: createDuplicateLinkId(),
    artifactId: input.existingId,
    fileName: input.duplicate.fileName,
    sourceType: input.duplicate.sourceType,
    sourceMethod: input.duplicate.sourceMethod,
    sha256: input.duplicate.sha256,
    importedAt: input.duplicate.importedAt,
    createdAt,
  });
  if (!parsed.success) {
    return null;
  }
  const link = parsed.data;
  useIntakeStore.getState().addDuplicateLink(link);
  try {
    const vault = deps.vault === undefined ? await getVaultStore() : deps.vault;
    await vault?.saveDuplicateLink?.(link);
  } catch {
    // The in-memory link still shows for this session.
  }
  return link;
}

export function duplicateLinksForArtifact(
  links: DuplicateLink[],
  artifactId: string,
): DuplicateLink[] {
  return links.filter((link) => link.artifactId === artifactId);
}

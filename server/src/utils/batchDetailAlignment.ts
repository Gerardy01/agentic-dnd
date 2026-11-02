/**
 * Batched detail prompts send every target stub with its position in the batch (`index`) and the AI echoes it back.
 * This orders the returned details by that index, so details[i] belongs to batchStubs[i], and verifies every stub
 * got exactly one detail. A reordered response is fixed; an incomplete or duplicated one throws, which the AI
 * provider's `validate` option turns into a retry.
 */
export const alignBatchDetails = <TDetail extends { index: number }>(
  details: TDetail[],
  batchStubs: Array<{ name: string }>,
  entityLabel: string
): TDetail[] => {
  const detailsByIndex = new Map(details.map((detail) => [detail.index, detail]));
  const alignedDetails: TDetail[] = [];
  const missingNames: string[] = [];

  batchStubs.forEach((stub, index) => {
    const detail = detailsByIndex.get(index);
    if (!detail) {
      missingNames.push(`"${stub.name}"`);
      return;
    }

    alignedDetails.push(detail);
  });

  // With every index present, a longer response can only mean duplicated indexes
  if (missingNames.length > 0 || details.length !== batchStubs.length) {
    throw new Error(
      `AI returned ${details.length} ${entityLabel} detail(s) for a batch of ${batchStubs.length}` +
      (missingNames.length > 0 ? `; missing details for: ${missingNames.join(', ')}` : '; some indexes were duplicated')
    );
  }

  return alignedDetails;
};

/** Splits a list into consecutive batches of at most `batchSize` entries. */
export const splitIntoBatches = <T>(entries: T[], batchSize: number): T[][] => {
  const batches: T[][] = [];
  for (let batchStart = 0; batchStart < entries.length; batchStart += batchSize) {
    batches.push(entries.slice(batchStart, batchStart + batchSize));
  }

  return batches;
};

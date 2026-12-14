const { getIntegrationSdk } = require('../../api-util/sdk');

// Right after a transition, Sharetribe can answer 409 Conflict to a metadata update for a moment.
const RETRY_DELAYS_MS = [500, 1500, 3000];

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Update transaction's metadata with Integration API.
 * Note: top-level keys of the given metadata replace the existing keys.
 * A 409 Conflict is retried a few times before giving up.
 *
 * @param {string} transactionId Sharetribe transaction UUID
 * @param {Object} metadata
 * @param {Object} [options]
 * @param {Array<number>} [options.retryDelaysMs] waits between attempts after a 409
 */
const updateMetadata = async (
  transactionId,
  metadata,
  { retryDelaysMs = RETRY_DELAYS_MS } = {}
) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await getIntegrationSdk().transactions.updateMetadata({
        id: transactionId,
        metadata,
      });
    } catch (e) {
      if (e?.status !== 409 || attempt >= retryDelaysMs.length) {
        throw e;
      }
      await wait(retryDelaysMs[attempt]);
    }
  }
};

module.exports = updateMetadata;

const log = require('../../log');
const { getIntegrationSdk } = require('../../api-util/sdk');
const {
  buildShippingTracking,
  isShippedTrackingStatus,
  isDeliveredTrackingStatus,
} = require('./tracking');
const updateTransactionMetadata = require('../sharetribe/updateTransactionMetadata');

// Labels are bought only for purchases in this state (see server/api/shipping/buy-label.js)
const STATE_PURCHASED = 'state/purchased';
// "Shipped" in the purchase process
const STATE_DELIVERED = 'state/delivered';

const TRANSITION_OPERATOR_MARK_DELIVERED = 'transition/operator-mark-delivered';
// Start the 3-day inspection period on behalf of the customer
const TRANSITION_OPERATOR_CONFIRM_RECEIVED = 'transition/operator-confirm-received';
const TRANSITION_OPERATOR_CONFIRM_RECEIVED_FROM_PURCHASED =
  'transition/operator-confirm-received-from-purchased';

// The inspection period exists from this default-purchase process version onwards (the same
// version number in the dev and live marketplaces). Transactions created with an earlier
// version are only marked shipped.
const INSPECTION_PROCESS_VERSION = 2;

/**
 * Run an operator transition. Someone might have made a transition at the same time (e.g. the
 * provider marked the order shipped), so a conflict is not an error.
 *
 * @param {string} transactionId
 * @param {string} transitionName
 * @returns {Promise<boolean>} true if the transaction was transitioned
 */
const transitionAsOperator = async (transactionId, transitionName) => {
  try {
    await getIntegrationSdk().transactions.transition({
      id: transactionId,
      transition: transitionName,
      params: {},
    });
    return true;
  } catch (e) {
    if (e?.status === 409) {
      log.error(e, 'shippo-tracking-transition-conflict', { transactionId, transitionName });
      return false;
    }
    throw e;
  }
};

/**
 * Pick the operator transition to make for the tracking status, if any.
 *
 * - The carrier has the parcel (TRANSIT), and the provider hasn't marked the order shipped:
 *   mark it shipped.
 * - The carrier has delivered the parcel (DELIVERED), and the customer hasn't marked it received:
 *   start the inspection period (from the "shipped" state, or straight from "purchased" if the
 *   provider never marked it shipped).
 *
 * @param {Object} params
 * @param {string} params.state transaction state
 * @param {string} params.status Shippo tracking status
 * @param {boolean} params.hasInspection the transaction's process has the inspection period
 * @returns {Object|null} { transition, markedShipped, markedReceived } or null
 */
const getTrackingTransition = ({ state, status, hasInspection }) => {
  const isDelivered = isDeliveredTrackingStatus(status);

  if (isDelivered && hasInspection && state === STATE_PURCHASED) {
    return {
      transition: TRANSITION_OPERATOR_CONFIRM_RECEIVED_FROM_PURCHASED,
      markedShipped: true,
      markedReceived: true,
    };
  }
  if (isDelivered && hasInspection && state === STATE_DELIVERED) {
    return {
      transition: TRANSITION_OPERATOR_CONFIRM_RECEIVED,
      markedShipped: false,
      markedReceived: true,
    };
  }
  if (isShippedTrackingStatus(status) && state === STATE_PURCHASED) {
    return {
      transition: TRANSITION_OPERATOR_MARK_DELIVERED,
      markedShipped: true,
      markedReceived: false,
    };
  }
  return null;
};

/**
 * Apply a Shippo tracking update to a Sharetribe transaction:
 * 1. If the carrier has the parcel (TRANSIT) and the provider hasn't marked the order shipped,
 *    it's marked shipped with transition/operator-mark-delivered.
 * 2. If the carrier has delivered the parcel (DELIVERED) and the customer hasn't marked it
 *    received, the 3-day inspection period starts. Transactions made with a process version
 *    without the inspection period are only marked shipped.
 * 3. The tracking status and history are saved to metadata.shippingTracking.
 *
 * @param {Object} params
 * @param {string} params.transactionId Sharetribe transaction UUID
 * @param {Object} params.track Shippo Track (SDK format)
 * @param {boolean} [params.skipTrackingNumberCheck] Only for simulating test tracking updates
 * @returns {Promise<Object>} { status, markedShipped, markedReceived } or { skipped }
 */
const applyTrackingUpdate = async ({ transactionId, track, skipTrackingNumberCheck = false }) => {
  const response = await getIntegrationSdk().transactions.show({ id: transactionId });
  const transaction = response.data.data;
  const { metadata = {}, state, processVersion } = transaction.attributes;
  const labelTrackingNumber = metadata.shippingDetails?.trackingNumber;

  // The update must be for the label that was bought for this transaction
  if (!skipTrackingNumberCheck && labelTrackingNumber !== track.trackingNumber) {
    return { skipped: 'tracking-number-mismatch' };
  }

  const shippingTracking = buildShippingTracking(track, metadata.shippingTracking);
  const trackingTransition = getTrackingTransition({
    state,
    status: shippingTracking.status,
    hasInspection: processVersion >= INSPECTION_PROCESS_VERSION,
  });
  const transitioned = trackingTransition
    ? await transitionAsOperator(transactionId, trackingTransition.transition)
    : false;
  const markedShipped = transitioned && trackingTransition.markedShipped;
  const markedReceived = transitioned && trackingTransition.markedReceived;

  await updateTransactionMetadata(transactionId, {
    shippingTracking: {
      ...shippingTracking,
      ...(markedShipped ? { autoMarkedShippedAt: shippingTracking.updatedAt } : {}),
      ...(markedReceived ? { autoMarkedReceivedAt: shippingTracking.updatedAt } : {}),
    },
  });

  return { status: shippingTracking.status, markedShipped, markedReceived };
};

module.exports = applyTrackingUpdate;

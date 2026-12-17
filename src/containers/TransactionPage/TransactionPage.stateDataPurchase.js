import {
  TX_TRANSITION_ACTOR_CUSTOMER as CUSTOMER,
  TX_TRANSITION_ACTOR_PROVIDER as PROVIDER,
  CONDITIONAL_RESOLVER_WILDCARD,
  ConditionalResolver,
} from '../../transactions/transaction';

// From this default-purchase process version onwards, receiving the order starts a 3-day
// inspection period. Transactions keep the process version they were created with.
const INSPECTION_PROCESS_VERSION = 2;

/**
 * Get state data against product process for TransactionPage's UI.
 * I.e. info about showing action buttons, current state etc.
 *
 * @param {*} txInfo detials about transaction
 * @param {*} processInfo  details about process
 */
export const getStateDataForPurchaseProcess = (txInfo, processInfo) => {
  const { transaction, transactionRole, nextTransitions } = txInfo;
  const isProviderBanned = transaction?.provider?.attributes?.banned;
  const isShippable = transaction?.attributes?.protectedData?.deliveryMethod === 'shipping';
  const hasInspection = transaction?.attributes?.processVersion >= INSPECTION_PROCESS_VERSION;
  const _ = CONDITIONAL_RESOLVER_WILDCARD;

  const {
    processName,
    processState,
    states,
    transitions,
    isCustomer,
    actionButtonProps,
    leaveReviewProps,
  } = processInfo;

  // The customer's "I've received my order" button: it starts the inspection period, or in the
  // old process version, completes the order right away.
  const markReceivedButtonProps = transitionName =>
    actionButtonProps(transitionName, CUSTOMER, {
      actionButtonTranslationId: `TransactionPage.${processName}.${CUSTOMER}.transition-mark-received.actionButton`,
      actionButtonTranslationErrorId: `TransactionPage.${processName}.${CUSTOMER}.transition-mark-received.actionError`,
    });

  return new ConditionalResolver([processState, transactionRole])
    .cond([states.INQUIRY, CUSTOMER], () => {
      const transitionNames = Array.isArray(nextTransitions)
        ? nextTransitions.map(t => t.attributes.name)
        : [];
      const requestAfterInquiry = transitions.REQUEST_PAYMENT_AFTER_INQUIRY;
      const hasCorrectNextTransition = transitionNames.includes(requestAfterInquiry);
      const showOrderPanel = !isProviderBanned && hasCorrectNextTransition;
      return { processName, processState, showOrderPanel, showDetailCardHeadings: true };
    })
    .cond([states.INQUIRY, PROVIDER], () => {
      return { processName, processState, showDetailCardHeadings: true };
    })
    .cond([states.PURCHASED, CUSTOMER], () => {
      // A shipped order can't have arrived before it's shipped: the customer gets the
      // "I've received my order" button once the provider or Shippo tracking marks it shipped.
      // (Shippo can still mark it delivered straight from here.)
      if (isShippable) {
        return { processName, processState, showDetailCardHeadings: true, showExtraInfo: true };
      }
      return {
        processName,
        processState,
        showDetailCardHeadings: true,
        showActionButtons: true,
        showExtraInfo: true,
        primaryButtonProps: markReceivedButtonProps(
          hasInspection
            ? transitions.CONFIRM_RECEIVED_FROM_PURCHASED
            : transitions.MARK_RECEIVED_FROM_PURCHASED
        ),
      };
    })
    .cond([states.PURCHASED, PROVIDER], () => {
      const actionButtonTranslationId = isShippable
        ? `TransactionPage.${processName}.${PROVIDER}.transition-mark-delivered.actionButtonShipped`
        : `TransactionPage.${processName}.${PROVIDER}.transition-mark-delivered.actionButton`;

      return {
        processName,
        processState,
        showDetailCardHeadings: true,
        showActionButtons: true,
        primaryButtonProps: actionButtonProps(transitions.MARK_DELIVERED, PROVIDER, {
          actionButtonTranslationId,
        }),
      };
    })
    .cond([states.DELIVERED, CUSTOMER], () => {
      return {
        processName,
        processState,
        showDetailCardHeadings: true,
        showDispute: true,
        showActionButtons: true,
        primaryButtonProps: markReceivedButtonProps(
          hasInspection ? transitions.CONFIRM_RECEIVED : transitions.MARK_RECEIVED
        ),
      };
    })
    .cond([states.INSPECTION, CUSTOMER], () => {
      // The customer has 3 days to check the order: complete it (pays the provider) or dispute it
      return {
        processName,
        processState,
        showDetailCardHeadings: true,
        showExtraInfo: true,
        showDispute: true,
        showActionButtons: true,
        primaryButtonProps: actionButtonProps(transitions.MARK_RECEIVED, CUSTOMER, {
          actionButtonTranslationId: `TransactionPage.${processName}.${CUSTOMER}.inspection.completeOrder`,
          actionButtonTranslationErrorId: `TransactionPage.${processName}.${CUSTOMER}.inspection.completeOrderError`,
        }),
      };
    })
    .cond([states.INSPECTION, PROVIDER], () => {
      return { processName, processState, showDetailCardHeadings: true, showExtraInfo: true };
    })
    .cond([states.COMPLETED, _], () => {
      return {
        processName,
        processState,
        showDetailCardHeadings: true,
        showReviewAsFirstLink: true,
        showActionButtons: true,
        primaryButtonProps: leaveReviewProps,
      };
    })
    .cond([states.REVIEWED_BY_PROVIDER, CUSTOMER], () => {
      return {
        processName,
        processState,
        showDetailCardHeadings: true,
        showReviewAsSecondLink: true,
        showActionButtons: true,
        primaryButtonProps: leaveReviewProps,
      };
    })
    .cond([states.REVIEWED_BY_CUSTOMER, PROVIDER], () => {
      return {
        processName,
        processState,
        showDetailCardHeadings: true,
        showReviewAsSecondLink: true,
        showActionButtons: true,
        primaryButtonProps: leaveReviewProps,
      };
    })
    .cond([states.REVIEWED, _], () => {
      return { processName, processState, showDetailCardHeadings: true, showReviews: true };
    })
    .default(() => {
      // Default values for other states
      return { processName, processState, showDetailCardHeadings: true };
    })
    .resolve();
};

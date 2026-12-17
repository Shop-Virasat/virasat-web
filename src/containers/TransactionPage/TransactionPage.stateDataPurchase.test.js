import { fakeIntl, createTransaction } from '../../util/testData';
import { getProcess } from '../../transactions/transaction';
import { getStateData } from './TransactionPage.stateData';

const process = getProcess('default-purchase');
const { transitions } = process;

const stateDataFor = ({
  lastTransition,
  processVersion,
  transactionRole = 'customer',
  deliveryMethod,
}) => {
  const onTransition = jest.fn(() => Promise.resolve());
  const baseTransaction = createTransaction({
    id: 'tx-1',
    lastTransition,
    processVersion,
    transitions: [],
  });
  const transaction = deliveryMethod
    ? {
        ...baseTransaction,
        attributes: { ...baseTransaction.attributes, protectedData: { deliveryMethod } },
      }
    : baseTransaction;
  const stateData = getStateData(
    { transaction, transactionRole, intl: fakeIntl, onTransition },
    process
  );
  return { stateData, onTransition, transaction };
};

const transitionOfPrimaryButton = ({ stateData, onTransition }) => {
  stateData.primaryButtonProps.onAction();
  return onTransition.mock.calls[0][1];
};

describe('TransactionPage state data for default-purchase', () => {
  it('starts the inspection period when the customer receives a shipped order', () => {
    const result = stateDataFor({ lastTransition: transitions.MARK_DELIVERED, processVersion: 2 });
    expect(result.stateData.processState).toBe('delivered');
    expect(transitionOfPrimaryButton(result)).toBe(transitions.CONFIRM_RECEIVED);
  });

  it('starts the inspection period when the customer receives an order not marked shipped', () => {
    const result = stateDataFor({
      lastTransition: transitions.CONFIRM_PAYMENT,
      processVersion: 2,
      deliveryMethod: 'pickup',
    });
    expect(result.stateData.processState).toBe('purchased');
    expect(transitionOfPrimaryButton(result)).toBe(transitions.CONFIRM_RECEIVED_FROM_PURCHASED);
  });

  it('hides the received button until a shipped order has been shipped', () => {
    const purchased = stateDataFor({
      lastTransition: transitions.CONFIRM_PAYMENT,
      processVersion: 2,
      deliveryMethod: 'shipping',
    });
    expect(purchased.stateData.processState).toBe('purchased');
    expect(purchased.stateData.showActionButtons).toBeFalsy();
    expect(purchased.stateData.primaryButtonProps).toBeUndefined();
    expect(purchased.stateData.showExtraInfo).toBe(true);

    const shipped = stateDataFor({
      lastTransition: transitions.MARK_DELIVERED,
      processVersion: 2,
      deliveryMethod: 'shipping',
    });
    expect(transitionOfPrimaryButton(shipped)).toBe(transitions.CONFIRM_RECEIVED);

    const shippedByShippo = stateDataFor({
      lastTransition: transitions.OPERATOR_MARK_DELIVERED,
      processVersion: 2,
      deliveryMethod: 'shipping',
    });
    expect(transitionOfPrimaryButton(shippedByShippo)).toBe(transitions.CONFIRM_RECEIVED);
  });

  it('keeps the old buttons for orders made with process version 1', () => {
    const shipped = stateDataFor({ lastTransition: transitions.MARK_DELIVERED, processVersion: 1 });
    expect(transitionOfPrimaryButton(shipped)).toBe(transitions.MARK_RECEIVED);

    const purchased = stateDataFor({
      lastTransition: transitions.CONFIRM_PAYMENT,
      processVersion: 1,
    });
    expect(transitionOfPrimaryButton(purchased)).toBe(transitions.MARK_RECEIVED_FROM_PURCHASED);
  });

  it('lets the customer complete or dispute the order during the inspection period', () => {
    [transitions.CONFIRM_RECEIVED, transitions.OPERATOR_CONFIRM_RECEIVED_FROM_PURCHASED].forEach(
      lastTransition => {
        const result = stateDataFor({ lastTransition, processVersion: 2 });
        expect(result.stateData.processState).toBe('inspection');
        expect(result.stateData.showDispute).toBe(true);
        expect(result.stateData.showExtraInfo).toBe(true);
        expect(result.stateData.primaryButtonProps.buttonText).toBe(
          'TransactionPage.default-purchase.customer.inspection.completeOrder'
        );
        expect(transitionOfPrimaryButton(result)).toBe(transitions.MARK_RECEIVED);
      }
    );
  });

  it('shows the provider info about the inspection period, without actions', () => {
    const { stateData } = stateDataFor({
      lastTransition: transitions.OPERATOR_CONFIRM_RECEIVED,
      processVersion: 2,
      transactionRole: 'provider',
    });
    expect(stateData.processState).toBe('inspection');
    expect(stateData.showExtraInfo).toBe(true);
    expect(stateData.showActionButtons).toBeFalsy();
    expect(stateData.primaryButtonProps).toBeUndefined();
  });

  it('completes the order after the inspection period', () => {
    const { stateData } = stateDataFor({
      lastTransition: transitions.AUTO_MARK_RECEIVED_FROM_INSPECTION,
      processVersion: 2,
    });
    expect(stateData.processState).toBe('received');
  });
});

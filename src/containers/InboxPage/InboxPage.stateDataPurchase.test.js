import React from 'react';
import '@testing-library/jest-dom';

import { createListing, createTransaction, createUser, fakeIntl } from '../../util/testData';
import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';
import {
  TX_TRANSITION_ACTOR_CUSTOMER,
  TX_TRANSITION_ACTOR_PROVIDER,
  getProcess,
} from '../../transactions/transaction';

import { getStateData } from './InboxPage.stateData';
import { InboxItem } from './InboxPage';

const { screen } = testingLibrary;
const purchaseTransitions = getProcess('default-purchase').transitions;

// A purchase the provider has marked as shipped (or as delivered, for pickup)
const markedDeliveredPurchase = deliveryMethod => {
  const tx = createTransaction({
    id: `marked-delivered-${deliveryMethod}`,
    processName: 'default-purchase',
    lastTransition: purchaseTransitions.MARK_DELIVERED,
    customer: createUser('customer'),
    provider: createUser('provider'),
    listing: createListing('listing', {
      publicData: { transactionProcessAlias: 'default-purchase' },
    }),
  });
  return { ...tx, attributes: { ...tx.attributes, protectedData: { deliveryMethod } } };
};

describe('InboxPage state data for the purchase process', () => {
  it('shows the provider "Shipped" for a shipped order on its way', () => {
    const stateData = getStateData({
      transaction: markedDeliveredPurchase('shipping'),
      transactionRole: TX_TRANSITION_ACTOR_PROVIDER,
    });
    expect(stateData).toEqual({
      processName: 'default-purchase',
      processState: 'delivered',
      statusMessageId: 'InboxPage.default-purchase.shipped.status',
    });
  });

  it('keeps the default status for the provider of a pickup order', () => {
    const stateData = getStateData({
      transaction: markedDeliveredPurchase('pickup'),
      transactionRole: TX_TRANSITION_ACTOR_PROVIDER,
    });
    expect(stateData).toEqual({ processName: 'default-purchase', processState: 'delivered' });
  });

  it('keeps the default status for the customer of a shipped order', () => {
    const stateData = getStateData({
      transaction: markedDeliveredPurchase('shipping'),
      transactionRole: TX_TRANSITION_ACTOR_CUSTOMER,
    });
    expect(stateData).toEqual({
      processName: 'default-purchase',
      processState: 'delivered',
      actionNeeded: true,
    });
  });

  it('renders the "Shipped" status in the provider inbox item', () => {
    const tx = markedDeliveredPurchase('shipping');
    const transactionRole = TX_TRANSITION_ACTOR_PROVIDER;
    render(
      <InboxItem
        tx={tx}
        transactionRole={transactionRole}
        intl={fakeIntl}
        stateData={getStateData({ transaction: tx, transactionRole })}
        isBooking={false}
        isPurchase={true}
        stockType="multipleItems"
      />
    );
    expect(screen.getByText('InboxPage.default-purchase.shipped.status')).toBeInTheDocument();
    expect(screen.queryByText('InboxPage.default-purchase.delivered.status')).toBeNull();
  });
});

jest.mock('../../api-util/sdk', () => ({ getIntegrationSdk: jest.fn() }));
jest.mock('../sharetribe/updateTransactionMetadata', () => jest.fn(() => Promise.resolve()));
jest.mock('../../log', () => ({ error: jest.fn() }));

const { getIntegrationSdk } = require('../../api-util/sdk');
const updateTransactionMetadata = require('../sharetribe/updateTransactionMetadata');
const applyTrackingUpdate = require('./applyTrackingUpdate');

const transactionId = '6acc714b-ce0d-4cd3-a143-f450eecf05f5';
const trackingNumber = '9205590164917312751089';

const trackWithStatus = status => ({
  carrier: 'usps',
  trackingNumber,
  trackingStatus: { status, statusDetails: status },
  trackingHistory: [{ status, statusDetails: status }],
});

describe('applyTrackingUpdate', () => {
  const show = jest.fn();
  const transition = jest.fn();

  const mockTransaction = (
    state,
    { processVersion = 2, metadata = { shippingDetails: { trackingNumber } } } = {}
  ) =>
    show.mockResolvedValue({
      data: { data: { attributes: { state, processVersion, metadata } } },
    });

  const expectTransition = transitionName =>
    expect(transition).toHaveBeenCalledWith({
      id: transactionId,
      transition: transitionName,
      params: {},
    });

  const savedTracking = () => updateTransactionMetadata.mock.calls[0][1].shippingTracking;

  beforeEach(() => {
    jest.clearAllMocks();
    getIntegrationSdk.mockReturnValue({ transactions: { show, transition } });
    transition.mockResolvedValue({});
  });

  it('marks the order shipped when the carrier has the parcel', async () => {
    mockTransaction('state/purchased');
    const result = await applyTrackingUpdate({ transactionId, track: trackWithStatus('TRANSIT') });

    expectTransition('transition/operator-mark-delivered');
    expect(result).toEqual({ status: 'TRANSIT', markedShipped: true, markedReceived: false });
    expect(savedTracking().status).toBe('TRANSIT');
    expect(savedTracking().autoMarkedShippedAt).toBe(savedTracking().updatedAt);
    expect(savedTracking().autoMarkedReceivedAt).toBeNull();
  });

  it('starts the inspection period when a shipped order is delivered', async () => {
    mockTransaction('state/delivered');
    const result = await applyTrackingUpdate({
      transactionId,
      track: trackWithStatus('DELIVERED'),
    });

    expect(transition).toHaveBeenCalledTimes(1);
    expectTransition('transition/operator-confirm-received');
    expect(result).toEqual({ status: 'DELIVERED', markedShipped: false, markedReceived: true });
    expect(savedTracking().autoMarkedReceivedAt).toBe(savedTracking().updatedAt);
  });

  it('starts the inspection period when the provider never marked the order shipped', async () => {
    mockTransaction('state/purchased');
    const result = await applyTrackingUpdate({
      transactionId,
      track: trackWithStatus('DELIVERED'),
    });

    expect(transition).toHaveBeenCalledTimes(1);
    expectTransition('transition/operator-confirm-received-from-purchased');
    expect(result).toEqual({ status: 'DELIVERED', markedShipped: true, markedReceived: true });
    expect(savedTracking().autoMarkedShippedAt).toBe(savedTracking().updatedAt);
    expect(savedTracking().autoMarkedReceivedAt).toBe(savedTracking().updatedAt);
  });

  it('does nothing more once the customer has marked the order received', async () => {
    mockTransaction('state/inspection');
    const result = await applyTrackingUpdate({
      transactionId,
      track: trackWithStatus('DELIVERED'),
    });

    expect(transition).not.toHaveBeenCalled();
    expect(result).toEqual({ status: 'DELIVERED', markedShipped: false, markedReceived: false });
    expect(updateTransactionMetadata).toHaveBeenCalled();
  });

  it('only marks orders of the old process (without inspection) shipped', async () => {
    mockTransaction('state/purchased', { processVersion: 1 });
    const result = await applyTrackingUpdate({
      transactionId,
      track: trackWithStatus('DELIVERED'),
    });

    expectTransition('transition/operator-mark-delivered');
    expect(result).toEqual({ status: 'DELIVERED', markedShipped: true, markedReceived: false });
  });

  it('only saves the tracking of shipped orders of the old process', async () => {
    mockTransaction('state/delivered', { processVersion: 1 });
    const result = await applyTrackingUpdate({
      transactionId,
      track: trackWithStatus('DELIVERED'),
    });

    expect(transition).not.toHaveBeenCalled();
    expect(result).toEqual({ status: 'DELIVERED', markedShipped: false, markedReceived: false });
    expect(updateTransactionMetadata).toHaveBeenCalled();
  });

  it('does not mark the order shipped before the carrier has the parcel', async () => {
    mockTransaction('state/purchased');
    await applyTrackingUpdate({ transactionId, track: trackWithStatus('PRE_TRANSIT') });

    expect(transition).not.toHaveBeenCalled();
    expect(updateTransactionMetadata).toHaveBeenCalled();
  });

  it('ignores updates of other tracking numbers', async () => {
    mockTransaction('state/purchased', {
      metadata: { shippingDetails: { trackingNumber: 'OTHER' } },
    });
    const result = await applyTrackingUpdate({ transactionId, track: trackWithStatus('TRANSIT') });

    expect(result).toEqual({ skipped: 'tracking-number-mismatch' });
    expect(transition).not.toHaveBeenCalled();
    expect(updateTransactionMetadata).not.toHaveBeenCalled();
  });

  it('saves the tracking if the provider marked it shipped at the same time', async () => {
    mockTransaction('state/purchased');
    transition.mockRejectedValue({ status: 409 });
    const result = await applyTrackingUpdate({ transactionId, track: trackWithStatus('TRANSIT') });

    expect(result).toEqual({ status: 'TRANSIT', markedShipped: false, markedReceived: false });
    expect(savedTracking().autoMarkedShippedAt).toBeNull();
  });

  it('saves the tracking if the customer marked it received at the same time', async () => {
    mockTransaction('state/delivered');
    transition.mockRejectedValue({ status: 409 });
    const result = await applyTrackingUpdate({
      transactionId,
      track: trackWithStatus('DELIVERED'),
    });

    expect(result).toEqual({ status: 'DELIVERED', markedShipped: false, markedReceived: false });
    expect(savedTracking().autoMarkedReceivedAt).toBeNull();
  });

  it('keeps the earlier auto-marked times', async () => {
    const autoMarkedShippedAt = '2026-12-01T10:00:00.000Z';
    mockTransaction('state/inspection', {
      metadata: {
        shippingDetails: { trackingNumber },
        shippingTracking: { autoMarkedShippedAt, autoMarkedReceivedAt: autoMarkedShippedAt },
      },
    });
    await applyTrackingUpdate({ transactionId, track: trackWithStatus('DELIVERED') });

    expect(savedTracking().autoMarkedShippedAt).toBe(autoMarkedShippedAt);
    expect(savedTracking().autoMarkedReceivedAt).toBe(autoMarkedShippedAt);
  });
});

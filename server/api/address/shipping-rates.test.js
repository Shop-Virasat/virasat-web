jest.mock('../../services/shippo', () => ({ addresses: { validate: jest.fn() } }));
jest.mock('../../services/shipping/rates', () => ({ getShippingRatesForListing: jest.fn() }));
jest.mock('../../log', () => ({ error: jest.fn() }));

const ShippoServices = require('../../services/shippo');
const { getShippingRatesForListing } = require('../../services/shipping/rates');
const shippingRates = require('./shipping-rates');

const listingId = '6b1fbd03-cf8f-4e74-8dd9-95ed85ca349d';
const savedAddress = { name: 'Saved', street1: '1 Saved St', city: 'Austin', state: 'TX' };
const oneTimeAddress = {
  name: 'Jane Doe',
  phone: '5555550100',
  street1: '20 w 34th st',
  streetNo: '',
  city: 'new york',
  state: 'NY',
  zip: '10001',
};

const createRes = () => {
  const res = {};
  ['status', 'json', 'set', 'send', 'end'].forEach(fn => {
    res[fn] = jest.fn(() => res);
  });
  return res;
};

const createReq = body => ({
  body,
  email: 'buyer@example.com',
  currentUser: { attributes: { profile: { privateData: { shipToAddress: savedAddress } } } },
});

describe('shipping-rates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getShippingRatesForListing.mockResolvedValue({ shipmentId: 's1', rates: [], messages: [] });
  });

  it("uses the customer's saved address by default", async () => {
    const res = createRes();
    await shippingRates(createReq({ listingId }), res);

    expect(ShippoServices.addresses.validate).not.toHaveBeenCalled();
    expect(getShippingRatesForListing).toHaveBeenCalledWith(
      expect.objectContaining({ listingId, shipToAddress: savedAddress })
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('validates a one-time address and uses it, without saving it', async () => {
    ShippoServices.addresses.validate.mockResolvedValue({
      validationResults: { isValid: true },
      street1: '20 W 34TH ST',
      city: 'NEW YORK',
      state: 'NY',
      zip: '10001-3002',
    });
    const res = createRes();
    await shippingRates(createReq({ listingId, shipToAddress: oneTimeAddress }), res);

    const { shipToAddress } = getShippingRatesForListing.mock.calls[0][0];
    expect(shipToAddress).not.toBe(savedAddress);
    expect(shipToAddress.zip).toBe('10001-3002');
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('returns the validation messages if Shippo can not validate the one-time address', async () => {
    ShippoServices.addresses.validate.mockResolvedValue({
      validationResults: { isValid: false, messages: [{ text: 'Address not found.' }] },
    });
    const res = createRes();
    await shippingRates(createReq({ listingId, shipToAddress: oneTimeAddress }), res);

    expect(getShippingRatesForListing).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'invalid-address', messages: ['Address not found.'] })
    );
  });
});

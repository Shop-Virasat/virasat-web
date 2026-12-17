const { pickCheckoutRates } = require('./rates');

const rate = (token, amount, currency = 'USD') => ({
  objectId: `rate-${token}`,
  provider: token.split('_')[0].toUpperCase(),
  servicelevel: { token, name: token },
  amount,
  currency,
});

const picked = (rates, currency = 'USD') => pickCheckoutRates(rates, currency).map(r => r.objectId);

describe('pickCheckoutRates', () => {
  it('uses USPS Ground Advantage, even if another service is cheaper', () => {
    const rates = [
      rate('usps_priority', '12.40'),
      rate('ups_ground', '7.05'),
      rate('usps_ground_advantage', '7.90'),
    ];
    expect(picked(rates)).toEqual(['rate-usps_ground_advantage']);
  });

  it('uses the cheapest USPS service if Ground Advantage is not available', () => {
    const rates = [
      rate('usps_priority_express', '45.10'),
      rate('ups_ground', '9.00'),
      rate('usps_priority', '12.40'),
    ];
    expect(picked(rates)).toEqual(['rate-usps_priority']);
  });

  it('uses the cheapest service of any carrier if USPS is not available', () => {
    const rates = [rate('fedex_2_day', '25.00'), rate('fedex_ground', '11.00')];
    expect(picked(rates)).toEqual(['rate-fedex_ground']);
  });

  it('leaves out rates in other currencies', () => {
    const rates = [rate('usps_ground_advantage', '7.90', 'CAD'), rate('ups_ground', '10.05')];
    expect(picked(rates)).toEqual(['rate-ups_ground']);
  });

  it('handles a shipment without rates', () => {
    expect(pickCheckoutRates(undefined, 'USD')).toEqual([]);
    expect(pickCheckoutRates([], 'USD')).toEqual([]);
  });
});

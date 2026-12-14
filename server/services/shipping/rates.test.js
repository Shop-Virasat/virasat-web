const { pickCheckoutRates } = require('./rates');

const rate = (token, amount, currency = 'USD') => ({
  objectId: `rate-${token}`,
  provider: token.split('_')[0].toUpperCase(),
  servicelevel: { token, name: token },
  amount,
  currency,
});

describe('pickCheckoutRates', () => {
  it('shows only the checkout services, cheapest first', () => {
    const rates = [
      rate('usps_priority', '12.40'),
      rate('usps_priority_express', '45.10'),
      rate('ups_ground', '10.05'),
      rate('ups_next_day_air', '80.00'),
      rate('usps_ground_advantage', '7.90'),
    ];
    expect(pickCheckoutRates(rates, 'USD').map(r => r.objectId)).toEqual([
      'rate-usps_ground_advantage',
      'rate-ups_ground',
      'rate-usps_priority',
    ]);
  });

  it('shows every rate if none of the checkout services is available', () => {
    const rates = [rate('fedex_ground', '11.00'), rate('fedex_2_day', '25.00')];
    expect(pickCheckoutRates(rates, 'USD').map(r => r.objectId)).toEqual([
      'rate-fedex_ground',
      'rate-fedex_2_day',
    ]);
  });

  it('leaves out rates in other currencies', () => {
    const rates = [rate('usps_ground_advantage', '7.90', 'CAD'), rate('ups_ground', '10.05')];
    expect(pickCheckoutRates(rates, 'USD').map(r => r.objectId)).toEqual(['rate-ups_ground']);
  });

  it('handles a shipment without rates', () => {
    expect(pickCheckoutRates(undefined, 'USD')).toEqual([]);
  });
});

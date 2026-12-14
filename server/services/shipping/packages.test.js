const { PACKAGE_SIZE_PRESETS, getPackageSize, getShippoParcel } = require('./packages');

const CUBIC_FOOT = 1728;

describe('getShippoParcel', () => {
  it('maps the package size option to its preset parcel', () => {
    expect(getShippoParcel({ shippingPackageSize: 'medium' })).toEqual({
      length: '14',
      width: '12',
      height: '4',
      distanceUnit: 'in',
      weight: '3',
      massUnit: 'lb',
    });
  });

  it('returns null without a known package size', () => {
    expect(getShippoParcel({})).toBeNull();
    expect(getShippoParcel(undefined)).toBeNull();
    expect(getShippoParcel({ shippingPackageSize: 'huge' })).toBeNull();
    expect(getShippoParcel({ shippingPackageSize: 'toString' })).toBeNull();
    expect(getShippoParcel({ packageLength: 10, packageWidth: 10, packageHeight: 10 })).toBeNull();
  });
});

describe('getPackageSize', () => {
  it('returns the option only if it has a preset', () => {
    expect(getPackageSize({ shippingPackageSize: 'bridal' })).toEqual('bridal');
    expect(getPackageSize({ shippingPackageSize: 'other' })).toBeNull();
  });
});

describe('PACKAGE_SIZE_PRESETS', () => {
  it('keeps the boxes up to Extra Large within 1 cubic foot', () => {
    ['small', 'medium', 'large', 'extra_large'].forEach(size => {
      const { length, width, height } = PACKAGE_SIZE_PRESETS[size];
      expect(length * width * height).toBeLessThanOrEqual(CUBIC_FOOT);
    });
  });

  it('keeps every box under 2 cubic feet', () => {
    Object.values(PACKAGE_SIZE_PRESETS).forEach(({ length, width, height }) => {
      expect(length * width * height).toBeLessThan(2 * CUBIC_FOOT);
    });
  });

  it('gets heavier from one size to the next', () => {
    const weights = Object.values(PACKAGE_SIZE_PRESETS).map(p => p.weight);
    expect([...weights].sort((a, b) => a - b)).toEqual(weights);
  });
});

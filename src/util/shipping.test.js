import {
  formatShippingAddressLine,
  getProfileShippingAddress,
  getProfileShipToAddress,
  hasPackageSize,
  isCompleteShippingAddress,
} from './shipping';

const address = {
  name: 'Jane Rider',
  phone: '+13055550100',
  street1: '1 Stable Lane',
  streetNo: '',
  city: 'Wellington',
  state: 'FL',
  zip: '33414',
  country: 'US',
};

describe('shipping', () => {
  describe('getProfileShippingAddress', () => {
    it('returns the address from profile privateData', () => {
      const user = { attributes: { profile: { privateData: { shippingAddress: address } } } };
      expect(getProfileShippingAddress(user)).toEqual(address);
    });

    it('returns an empty object when the address is missing', () => {
      expect(getProfileShippingAddress(null)).toEqual({});
      expect(getProfileShippingAddress({ attributes: { profile: {} } })).toEqual({});
    });
  });

  describe('formatShippingAddressLine', () => {
    it('formats the address to a single line', () => {
      expect(formatShippingAddressLine(address)).toBe('1 Stable Lane, Wellington, FL 33414');
      expect(formatShippingAddressLine({ ...address, streetNo: 'Barn 2' })).toBe(
        '1 Stable Lane, Barn 2, Wellington, FL 33414'
      );
      expect(formatShippingAddressLine(undefined)).toBe('');
    });
  });

  describe('getProfileShipToAddress', () => {
    it('returns the ship-to address from profile privateData', () => {
      const user = { attributes: { profile: { privateData: { shipToAddress: address } } } };
      expect(getProfileShipToAddress(user)).toEqual(address);
      expect(getProfileShipToAddress(null)).toEqual({});
    });
  });

  describe('isCompleteShippingAddress', () => {
    it('returns true when the required fields exist', () => {
      expect(isCompleteShippingAddress(address)).toBe(true);
    });

    it('returns false when a required field is missing', () => {
      expect(isCompleteShippingAddress({ ...address, zip: '' })).toBe(false);
      expect(isCompleteShippingAddress({ ...address, phone: undefined })).toBe(false);
      expect(isCompleteShippingAddress(undefined)).toBe(false);
    });
  });

  describe('hasPackageSize', () => {
    it('returns true for package size options with a preset', () => {
      expect(hasPackageSize({ shippingPackageSize: 'small' })).toBe(true);
      expect(hasPackageSize({ shippingPackageSize: 'bridal' })).toBe(true);
    });

    it('returns false for a missing or unknown package size', () => {
      expect(hasPackageSize({})).toBe(false);
      expect(hasPackageSize({ shippingPackageSize: 'huge' })).toBe(false);
      expect(hasPackageSize({ packageLength: 12, packageWidth: 10, packageHeight: 4 })).toBe(false);
      expect(hasPackageSize(undefined)).toBe(false);
    });
  });
});

/**
 * Shipping helpers for Shippo-based delivery.
 *
 * - The provider's ship-from address is stored to the user profile
 *   (profile.privateData.shippingAddress). It's managed on the Shipping addresses page and used for
 *   all the provider's listings.
 * - The customer's ship-to address is stored to the user profile (profile.privateData.shipToAddress).
 * - The provider picks a package size on the listing's Details tab (listing field
 *   publicData.shippingPackageSize, set up in Console). The server maps it to a fixed parcel
 *   (server/services/shipping/packages.js).
 */

import { formatMoney } from './currency';
import { types as sdkTypes } from './sdkLoader';

const { Money } = sdkTypes;

export const US_COUNTRY = 'US';

// Address types of the Shipping addresses page. The address is validated with Shippo and saved
// to the user's profile.privateData (shipFrom => shippingAddress, shipTo => shipToAddress).
// Note: keep in sync with SHIPPING_ADDRESS_KEYS in server/api-util/shippingAddress.js
export const SHIP_FROM_ADDRESS = 'shipFrom';
export const SHIP_TO_ADDRESS = 'shipTo';
export const SHIPPING_ADDRESS_TYPES = [SHIP_FROM_ADDRESS, SHIP_TO_ADDRESS];

// Error code returned by the server, if Shippo can't validate the address.
// Note: keep in sync with INVALID_ADDRESS_ERROR_CODE in server/api/address/save-address.js
export const INVALID_ADDRESS_ERROR_CODE = 'invalid-address';

// Listing field (publicData) for the package size, and its options that have a parcel preset.
// Note: keep in sync with PACKAGE_SIZE_PRESETS in server/services/shipping/packages.js
export const PACKAGE_SIZE_FIELD = 'shippingPackageSize';
export const PACKAGE_SIZE_OPTIONS = ['small', 'medium', 'large', 'extra_large', 'bridal'];

const EMPTY_SHIPPING_ADDRESS = {};

/**
 * Get the ship-from address saved to the user's profile (Shipping addresses page).
 *
 * @param {Object} [user] currentUser entity
 * @returns {Object} shippingAddress or an empty object
 */
export const getProfileShippingAddress = user =>
  user?.attributes?.profile?.privateData?.shippingAddress || EMPTY_SHIPPING_ADDRESS;

/**
 * Get the ship-to address saved to the user's profile.
 *
 * @param {Object} [user] currentUser entity
 * @returns {Object} shipToAddress or an empty object
 */
export const getProfileShipToAddress = user =>
  user?.attributes?.profile?.privateData?.shipToAddress || EMPTY_SHIPPING_ADDRESS;

/**
 * Check that the US shipping address has all the required fields.
 *
 * @param {Object} [address]
 * @returns {boolean} true if name, phone, street1, city, state and zip exist
 */
export const isCompleteShippingAddress = address =>
  !!(
    address?.name &&
    address?.phone &&
    address?.street1 &&
    address?.city &&
    address?.state &&
    address?.zip
  );

/**
 * Check that the listing has a package size that the server can map to a parcel.
 *
 * @param {Object} [publicData] listing's publicData
 * @returns {boolean} true if publicData.shippingPackageSize is one of PACKAGE_SIZE_OPTIONS
 */
export const hasPackageSize = publicData =>
  PACKAGE_SIZE_OPTIONS.includes(publicData?.[PACKAGE_SIZE_FIELD]);

/**
 * Format the shipping address to a single line, e.g. "215 Clayton St, Apt 4, San Francisco, CA 94117"
 *
 * @param {Object} [address]
 * @returns {string}
 */
export const formatShippingAddressLine = address => {
  const { street1, streetNo, city, state, zip } = address || {};
  const stateAndZip = [state, zip].filter(Boolean).join(' ');
  return [street1, streetNo, city, stateAndZip].filter(Boolean).join(', ');
};

/**
 * Format a Shippo rate amount (e.g. "8.79") to a money string.
 *
 * @param {Object} intl
 * @param {Object} rate Shippo rate with amount and currency
 * @returns {string} formatted price
 */
export const formatShippingRatePrice = (intl, rate) =>
  formatMoney(intl, new Money(Math.round(Number(rate.amount) * 100), rate.currency));

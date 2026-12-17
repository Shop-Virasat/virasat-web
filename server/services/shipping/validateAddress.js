const ShippoServices = require('../shippo');
const {
  getAddressValidationMessages,
  getShippoAddress,
  getValidatedShippingAddress,
  isCompleteShippingAddress,
  pickShippingAddress,
} = require('./address');

// Note: keep in sync with INVALID_ADDRESS_ERROR_CODE in src/util/shipping.js
const INVALID_ADDRESS_ERROR_CODE = 'invalid-address';

const createError = (status, message, extra = {}) =>
  Object.assign(new Error(message), { status, statusText: message, data: {}, ...extra });

/**
 * Validate a shipping address with Shippo, without saving it anywhere.
 * Used for a ship-to address the customer uses for one order only.
 *
 * @param {Object} addressMaybe { name, phone, street1, streetNo, city, state, zip, country }
 * @returns {Promise<Object>} the address normalized by Shippo
 * @throws status 400 if the address is incomplete, or with code 'invalid-address' and
 * Shippo's messages if Shippo can't validate it
 */
const validateShippingAddress = async addressMaybe => {
  const address = pickShippingAddress(addressMaybe);
  if (!isCompleteShippingAddress(address)) {
    throw createError(400, 'Shipping address is incomplete');
  }

  const shippoAddress = await ShippoServices.addresses.validate(getShippoAddress(address));
  if (!shippoAddress?.validationResults?.isValid) {
    throw createError(400, 'Invalid shipping address', {
      code: INVALID_ADDRESS_ERROR_CODE,
      messages: getAddressValidationMessages(shippoAddress),
    });
  }

  return getValidatedShippingAddress(address, shippoAddress);
};

module.exports = { validateShippingAddress, INVALID_ADDRESS_ERROR_CODE };

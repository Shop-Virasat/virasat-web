const { getIntegrationSdk } = require('../../api-util/sdk');
const ShippoServices = require('../shippo');
const { getShippoAddress, isCompleteShippingAddress } = require('./address');
const { getShipmentMetadata, getShippingFeeAmount } = require('./fee');
const { getShippoParcel } = require('./packages');

// Checkout has no shipping-method step: every order ships with USPS Ground Advantage (Shippo
// service level token). If it isn't available for the addresses, the cheapest USPS service is
// used, and then the cheapest service of any carrier, so that checkout is never blocked.
const CHECKOUT_SERVICE_LEVEL = 'usps_ground_advantage';
const FALLBACK_CARRIER = 'USPS';

const createError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  error.statusText = message;
  error.data = {};
  return error;
};

const mapRate = rate => ({
  objectId: rate.objectId,
  provider: rate.provider,
  providerImage75: rate.providerImage75,
  servicelevelName: rate.servicelevel?.name,
  durationTerms: rate.durationTerms,
  estimatedDays: rate.estimatedDays,
  // The customer sees and pays the rate with the marketplace markup (if any)
  amount: getShippingFeeAmount(rate.amount),
  currency: rate.currency,
});

const cheapest = rates =>
  rates.reduce(
    (min, rate) => (!min || Number(rate.amount) < Number(min.amount) ? rate : min),
    null
  );

/**
 * Pick the one rate used at checkout, in the listing's currency: USPS Ground Advantage, or the
 * cheapest USPS service, or the cheapest service of any carrier.
 *
 * @param {Array<Object>} rates Shippo rates (SDK format)
 * @param {string} currency listing's currency
 * @returns {Array<Object>} the picked rate for the client app, or [] if there are no rates
 */
const pickCheckoutRates = (rates = [], currency) => {
  const inCurrency = (rates || []).filter(rate => rate.currency === currency);
  const picked =
    cheapest(inCurrency.filter(rate => rate.servicelevel?.token === CHECKOUT_SERVICE_LEVEL)) ||
    cheapest(inCurrency.filter(rate => rate.provider === FALLBACK_CARRIER)) ||
    cheapest(inCurrency);
  return picked ? [mapRate(picked)] : [];
};

/**
 * Create a Shippo shipment for the listing and get its rates.
 *
 * - Ship-from address: provider's profile.privateData.shippingAddress (read with Integration API)
 * - Ship-to address: the customer's profile.privateData.shipToAddress
 * - Parcel: the listing's package size preset (see packages.js)
 *
 * @param {Object} params
 * @param {string} params.listingId listing UUID
 * @param {Object} params.shipToAddress customer's ship-to address
 * @param {string} [params.customerEmail]
 * @returns {Promise<Object>} { shipmentId, rates, messages }
 */
const getShippingRatesForListing = async ({ listingId, shipToAddress, customerEmail }) => {
  if (!isCompleteShippingAddress(shipToAddress)) {
    throw createError(400, 'Shipping address is required');
  }

  const listingResponse = await getIntegrationSdk().listings.show({
    id: listingId,
    include: ['author'],
  });
  const listing = listingResponse.data.data;
  const author = listingResponse.data.included?.find(i => i.type === 'user');
  const { publicData, price, state } = listing.attributes;

  if (state !== 'published' || !publicData?.shippingEnabled) {
    throw createError(400, 'Shipping is not available for this listing');
  }

  const shipFromAddress = author?.attributes?.profile?.privateData?.shippingAddress;
  if (!isCompleteShippingAddress(shipFromAddress)) {
    throw createError(400, 'Listing ship-from address is missing');
  }

  const parcel = getShippoParcel(publicData);
  if (!parcel) {
    throw createError(400, 'Listing package size is missing');
  }

  const shipment = await ShippoServices.shipments.create({
    addressFrom: getShippoAddress(shipFromAddress, author?.attributes?.email),
    addressTo: getShippoAddress(shipToAddress, customerEmail),
    parcels: [parcel],
    // QR code lets the provider drop off the parcel without printing the label.
    // Shippo returns it with the label for carriers that support it (e.g. USPS domestic).
    extra: { qrCodeRequested: true },
    metadata: getShipmentMetadata(listingId),
    async: false,
  });

  return {
    shipmentId: shipment.objectId,
    rates: pickCheckoutRates(shipment.rates, price?.currency),
    messages: (shipment.messages || []).map(m => m.text).filter(Boolean),
  };
};

module.exports = {
  CHECKOUT_SERVICE_LEVEL,
  pickCheckoutRates,
  getShippingRatesForListing,
};

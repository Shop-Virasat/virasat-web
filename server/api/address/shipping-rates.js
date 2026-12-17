const log = require('../../log');
const { handleError, serialize } = require('../../api-util/sdk');
const { getShippingRatesForListing } = require('../../services/shipping/rates');
const { validateShippingAddress } = require('../../services/shipping/validateAddress');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/address/shipping-rates
 *
 * Fetch Shippo shipping rates for the given listing, from the provider's ship-from address to the
 * customer's ship-to address. See services/shipping/rates.js.
 *
 * The ship-to address is the current user's saved one, unless the request gives a ship-to
 * address for this order only. That one is validated with Shippo, but not saved.
 *
 * Request body: { listingId, shipToAddress? }
 * Response: { data: { shipmentId, rates, messages, shipToAddress } }
 * Errors: 400 { code: 'invalid-address', messages } if Shippo can't validate the given address
 */
const shippingRates = async (req, res) => {
  const { listingId: listingIdMaybe, shipToAddress: oneTimeShipToAddress } = req.body || {};
  const listingId = listingIdMaybe?.uuid || listingIdMaybe;

  if (typeof listingId !== 'string' || !UUID_REGEX.test(listingId)) {
    return res.status(400).json({ error: 'Invalid listingId' });
  }

  try {
    const shipToAddress = oneTimeShipToAddress
      ? await validateShippingAddress(oneTimeShipToAddress)
      : req.currentUser.attributes.profile?.privateData?.shipToAddress;

    const rates = await getShippingRatesForListing({
      listingId,
      shipToAddress,
      customerEmail: req.email,
    });
    const data = oneTimeShipToAddress ? { ...rates, shipToAddress } : rates;

    return res
      .status(200)
      .set('Content-Type', 'application/transit+json')
      .send(serialize({ data }))
      .end();
  } catch (e) {
    if (e.status === 400) {
      const codeMaybe = e.code ? { code: e.code, messages: e.messages } : {};
      return res.status(400).json({ error: e.message, ...codeMaybe });
    }
    log.error(e, 'shipping-rates-failed');
    return handleError(res, e, { skipErrorLogging: true });
  }
};

module.exports = shippingRates;

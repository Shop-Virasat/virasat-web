const log = require('../../log');
const { handleError, serialize } = require('../../api-util/sdk');
const { getShippingRatesForListing } = require('../../services/shipping/rates');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/address/shipping-rates
 *
 * Fetch Shippo shipping rates for the given listing, from the provider's ship-from address to the
 * current user's ship-to address. See services/shipping/rates.js.
 *
 * Request body: { listingId }
 * Response: { data: { shipmentId, rates, messages } }
 */
const shippingRates = async (req, res) => {
  const { listingId: listingIdMaybe } = req.body || {};
  const listingId = listingIdMaybe?.uuid || listingIdMaybe;

  if (typeof listingId !== 'string' || !UUID_REGEX.test(listingId)) {
    return res.status(400).json({ error: 'Invalid listingId' });
  }

  try {
    const data = await getShippingRatesForListing({
      listingId,
      shipToAddress: req.currentUser.attributes.profile?.privateData?.shipToAddress,
      customerEmail: req.email,
    });

    return res
      .status(200)
      .set('Content-Type', 'application/transit+json')
      .send(serialize({ data }))
      .end();
  } catch (e) {
    if (e.status === 400) {
      return res.status(400).json({ error: e.message });
    }
    log.error(e, 'shipping-rates-failed');
    return handleError(res, e, { skipErrorLogging: true });
  }
};

module.exports = shippingRates;

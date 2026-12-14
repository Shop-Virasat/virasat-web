/**
 * Package size presets.
 *
 * Sellers pick a package size on the listing (listing field "shippingPackageSize", set up in
 * Console) instead of typing the box dimensions and weight. Each option is mapped to a fixed
 * parcel that is sent to Shippo when rates are fetched and the label is bought.
 *
 * - Weight is the top of the option's weight band, so the carrier never bills more than what
 *   the buyer paid (heavier or bigger parcels than declared are billed to the marketplace's
 *   Shippo account afterwards).
 * - Boxes up to Extra Large stay at or under 1 cubic foot (1728 cu in), so USPS bills them by
 *   actual weight. Over 1 cubic foot, carriers bill by dimensional weight (L x W x H / 139).
 * - Every box stays under 2 cubic feet (3456 cu in): USPS charges a large extra fee above that.
 *   A 24 x 18 x 10 bridal box cost 3x the 22 x 16 x 8 one in Shippo's rates (Dec 2026).
 *
 * Note: keep the option keys in sync with the listing field's options in Console and with
 * PACKAGE_SIZE_PRESETS in src/util/shipping.js
 */

const PACKAGE_SIZE_FIELD = 'shippingPackageSize';

const DISTANCE_UNIT = 'in';
const MASS_UNIT = 'lb';

// Dimensions in inches, weight in pounds
const PACKAGE_SIZE_PRESETS = {
  // Poly mailer: dupatta, kurta, top, blouse
  small: { length: 13, width: 10, height: 2, weight: 1 },
  // Small box or large mailer: saree, shalwar kameez, anarkali
  medium: { length: 14, width: 12, height: 4, weight: 3 },
  // Box: lehenga, heavy embroidered saree, sherwani
  large: { length: 18, width: 14, height: 6, weight: 5 },
  // Box (1 cubic foot): heavy party-wear lehenga, embroidered gown
  extra_large: { length: 18, width: 12, height: 8, weight: 10 },
  // Large box: bridal lehenga with can-can, heavy bridal sets. Billed as about 21 lb by size.
  // Up to 20 lb: above that USPS Ground Advantage prices jump (cross-country $45 => $80 at 25 lb).
  bridal: { length: 22, width: 16, height: 8, weight: 20 },
};

/**
 * @param {Object} [publicData] listing's publicData
 * @returns {string|null} the listing's package size option, if it has a preset
 */
const getPackageSize = publicData => {
  const size = publicData?.[PACKAGE_SIZE_FIELD];
  return typeof size === 'string' && Object.hasOwn(PACKAGE_SIZE_PRESETS, size) ? size : null;
};

/**
 * Get the Shippo parcel for the listing's package size.
 *
 * @param {Object} [publicData] listing's publicData
 * @returns {Object|null} Shippo parcel, or null if the listing has no known package size
 */
const getShippoParcel = publicData => {
  const size = getPackageSize(publicData);
  if (!size) {
    return null;
  }
  const { length, width, height, weight } = PACKAGE_SIZE_PRESETS[size];
  return {
    length: `${length}`,
    width: `${width}`,
    height: `${height}`,
    distanceUnit: DISTANCE_UNIT,
    weight: `${weight}`,
    massUnit: MASS_UNIT,
  };
};

module.exports = {
  PACKAGE_SIZE_FIELD,
  PACKAGE_SIZE_PRESETS,
  getPackageSize,
  getShippoParcel,
};

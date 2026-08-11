import Market from '../models/Market.js';
import { AppError } from '../utils/AppError.js';

/**
 * Location resolution for weather lookups.
 *
 * Markets in the database carry optional latitude/longitude. When those are
 * present they are used directly (preferring exact coordinates over ambiguous
 * text names). When a market has no coordinates, the district centroid is used;
 * when only a state is given, the state centroid is used.
 */

// Curated centroid coordinates for common Indian districts (lat, lon).
export const DISTRICT_COORDS = {
  pune: [18.5204, 73.8567],
  'north west delhi': [28.68, 77.1],
  nashik: [19.9975, 73.7898],
  indore: [22.7196, 75.8577],
  amritsar: [31.634, 74.8723],
  kalaburagi: [17.3297, 76.8343],
  'gulbarga': [17.3297, 76.8343],
  delhi: [28.7041, 77.1025],
  'new delhi': [28.6139, 77.209],
  'pune rural': [18.5204, 73.8567],
  satara: [17.6805, 74.0183],
  solapur: [17.6599, 75.9064],
  sangli: [16.8524, 74.5815],
  kolhapur: [16.705, 74.2433],
  ahmednagar: [19.0948, 74.738],
  jalgaon: [21.0077, 75.5626],
  'ahmedabad': [23.0225, 72.5714],
  'sabarkantha': [23.7339, 73.0485],
  'banaskantha': [24.168, 72.4365],
  jaipur: [26.9124, 75.7873],
  ajmer: [26.4499, 74.6399],
  jodhpur: [26.2389, 73.0243],
  bikaner: [28.0229, 73.3119],
  kanpur: [26.4499, 80.3319],
  lucknow: [26.8467, 80.9462],
  varanasi: [25.3176, 82.9739],
  'agra': [27.1767, 78.0081],
  'meerut': [28.9845, 77.7064],
  patna: [25.5941, 85.1376],
  gaya: [24.7914, 85.0002],
  'madhubani': [26.3583, 86.0713],
  'north 24 parganas': [22.5887, 88.4189],
  'south 24 parganas': [22.1187, 88.529],
  bardhaman: [23.2406, 87.8674],
  hooghly: [22.911, 88.3976],
  'east godavari': [17.0, 81.8],
  'west godavari': [16.9, 81.4],
  'krishna': [16.5, 80.9],
  guntur: [16.3067, 80.4365],
  'prakasam': [15.5, 79.75],
  'nashik rural': [19.9975, 73.7898],
  bengaluru: [12.9716, 77.5946],
  'bengaluru urban': [12.9716, 77.5946],
  mysuru: [12.2958, 76.6394],
  'belagavi': [15.8497, 74.4977],
  hubballi: [15.3647, 75.124],
  dharwad: [15.4589, 75.0078],
  'mandya': [12.5223, 76.8954],
  'chennai': [13.0827, 80.2707],
  coimbatore: [11.0168, 76.9558],
  'tiruchirappalli': [10.7905, 78.7047],
  madurai: [9.9252, 78.1198],
  erode: [11.341, 77.7172],
  'rajkot': [22.3039, 70.8022],
  surat: [21.1702, 72.8311],
  vadodara: [22.3072, 73.1812],
  'nagpur': [21.1458, 79.0882],
  aurangabad: [19.8762, 75.3433],
  'chhatrapati sambhajinagar': [19.8762, 75.3433],
  'chhatrapati sambhaji nagar': [19.8762, 75.3433],
  'amravati': [20.9374, 77.7796],
  'yavatmal': [20.3888, 78.1204],
  'ludhiana': [30.901, 75.8573],
  patiala: [30.3398, 76.3869],
  'jalandhar': [31.326, 75.5762],
  'firozpur': [30.9331, 74.6134],
  'hoshiarpur': [31.5315, 75.9126],
  'hisar': [29.1492, 75.7217],
  'rohtak': [28.8955, 76.6062],
  'karnal': [29.6857, 76.9905],
  'gurugram': [28.4595, 77.0266],
  'kota': [25.2138, 75.8648],
  udaipur: [24.5854, 73.7125],
  'alwar': [27.553, 76.6346],
  'bhilwara': [25.3506, 74.635],
  'udaipur rural': [24.5854, 73.7125],
  'raipur': [21.2514, 81.6296],
  'bilaspur': [22.0797, 82.1409],
  'durg': [21.1904, 81.2849],
  'bhubaneswar': [20.2961, 85.8245],
  khordha: [20.159, 85.6027],
  cuttack: [20.4625, 85.8828],
  'gajapati': [19.0863, 84.1263],
  'cuttack rural': [20.4625, 85.8828],
  'guwahati': [26.1445, 91.7362],
  kamrup: [26.1445, 91.7362],
  'dehradun': [30.3165, 78.0322],
  'haridwar': [29.9457, 78.1642],
  'shimla': [31.1048, 77.1734],
  'jammu': [32.7266, 74.857],
  'srinagar': [34.0837, 74.7973],
  'ranchi': [23.3441, 85.3096],
  jamshedpur: [22.8046, 86.2029],
  'bokaro': [23.6693, 86.1511],
  'thiruvananthapuram': [8.5241, 76.9366],
  'kochi': [9.9312, 76.2673],
  'kollam': [8.8932, 76.6141],
  'kannur': [11.8745, 75.3704],
  'thrissur': [10.5276, 76.2144],
  'chandigarh': [30.7333, 76.7794],
  'mumbai': [19.076, 72.8777],
  'mumbai suburban': [19.076, 72.8777],
  'thane': [19.2183, 72.9781],
  'raigad': [18.935, 73.0984],
  'palghar': [19.6966, 72.7681],
  'latur': [18.4088, 76.5604],
  'osmanabad': [18.1529, 76.033],
  'beed': [19.0137, 75.2998],
  'nanded': [19.1383, 77.321],
  'parbhani': [19.2638, 76.774],
  'dhule': [20.9042, 74.7749],
  'nandurbar': [21.3667, 74.25],
  'akola': [20.7002, 77.0085],
  'buldhana': [20.5432, 76.168],
  'wardha': [20.7453, 78.6022],
  'gondia': [21.4601, 80.192],
  'gadchiroli': [20.1809, 80.0046],
  'bhandara': [21.1715, 79.6463],
  'chandrapur': [19.9599, 79.3005],
  'washim': [20.1046, 77.133],
  'hingoli': [19.7204, 77.1409],
};

// Centroid coordinates for Indian states / UTs (lat, lon).
export const STATE_COORDS = {
  'andhra pradesh': [15.9129, 79.74],
  'arunachal pradesh': [28.218, 94.7278],
  assam: [26.2006, 92.9376],
  bihar: [25.0961, 85.3131],
  chhattisgarh: [21.2787, 81.8661],
  chattisgarh: [21.2787, 81.8661],
  goa: [15.2993, 74.124],
  gujarat: [22.2587, 71.1924],
  haryana: [29.0588, 76.0856],
  'himachal pradesh': [31.1048, 77.1734],
  jharkhand: [23.6102, 85.2799],
  karnataka: [15.3173, 75.7139],
  kerala: [10.8505, 76.2711],
  'madhya pradesh': [22.9734, 78.6569],
  maharashtra: [19.7515, 75.7139],
  manipur: [24.6637, 93.9063],
  meghalaya: [25.467, 91.3662],
  mizoram: [23.1645, 92.9376],
  nagaland: [26.1584, 94.5624],
  odisha: [20.9517, 85.0985],
  orissa: [20.9517, 85.0985],
  punjab: [31.1471, 75.3412],
  rajasthan: [27.0238, 74.2179],
  sikkim: [27.533, 88.5122],
  'tamil nadu': [11.1271, 78.6569],
  telangana: [18.1124, 79.0193],
  tripura: [23.9408, 91.9882],
  'uttar pradesh': [26.8467, 80.9462],
  uttarakhand: [30.0668, 79.0193],
  'west bengal': [22.9868, 87.855],
  'andaman and nicobar islands': [11.7401, 92.6586],
  chandigarh: [30.7333, 76.7794],
  delhi: [28.7041, 77.1025],
  'jammu and kashmir': [33.7782, 76.5762],
  ladakh: [34.2996, 78.6494],
  puducherry: [11.9416, 79.8083],
  'dadra and nagar haveli and daman and diu': [20.1809, 73.0169],
  lakshadweep: [10.3288, 72.7941],
};

const normalize = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Resolve a Market document (or its identifiers) to coordinates.
 *
 * Priority:
 *   1. market.latitude / market.longitude when present (exact location).
 *   2. district centroid lookup.
 *   3. state centroid lookup.
 *
 * @param {object} params
 * @param {string} [params.state]
 * @param {string} [params.district]
 * @param {string} [params.market]
 * @param {boolean} [params.allowMissing=false] - return null instead of throwing.
 * @returns {Promise<{state,district,market,latitude,longitude,label,resolvedBy}>}
 */
export async function resolveLocation({ state, district, market, allowMissing = false } = {}) {
  let coords = null;
  let resolvedBy = 'state';
  let marketDoc = null;

  if (market) {
    const query = {
      name: { $regex: new RegExp(`^${escapeRegex(String(market).trim())}$`, 'i') },
    };
    if (state) query.state = { $regex: new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i') };
    if (district) {
      query.district = { $regex: new RegExp(`^${escapeRegex(String(district).trim())}$`, 'i') };
    }
    marketDoc = await Market.findOne(query).lean();
  }

  if (marketDoc) {
    if (marketDoc.latitude != null && marketDoc.longitude != null) {
      coords = [marketDoc.latitude, marketDoc.longitude];
      resolvedBy = 'market';
    } else {
      district = district || marketDoc.district;
      state = state || marketDoc.state;
    }
  }

  if (!coords && district) {
    const districtKey = normalize(district);
    if (DISTRICT_COORDS[districtKey]) {
      coords = DISTRICT_COORDS[districtKey];
      resolvedBy = 'district';
    } else {
      // Try matching the market name itself (some markets encode their city).
      const marketKey = normalize(market || '');
      if (DISTRICT_COORDS[marketKey]) {
        coords = DISTRICT_COORDS[marketKey];
        resolvedBy = 'district';
      }
    }
  }

  if (!coords && state) {
    const stateKey = normalize(state);
    if (STATE_COORDS[stateKey]) {
      coords = STATE_COORDS[stateKey];
      resolvedBy = 'state';
    }
  }

  if (!coords) {
    if (allowMissing) return null;
    const locationName = [state, district, market].filter(Boolean).join(' / ') || 'unknown';
    throw new AppError(
      `Location not found: "${locationName}". No coordinates could be resolved. ` +
        'Please provide a valid state, district or market.',
      404
    );
  }

  const [latitude, longitude] = coords;
  const label = marketDoc?.name || market || district || state || `${latitude},${longitude}`;

  return {
    state: marketDoc?.state || state || '',
    district: marketDoc?.district || district || '',
    market: marketDoc?.name || market || '',
    latitude,
    longitude,
    label,
    resolvedBy,
  };
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

import Market from '../models/Market.js';
import Crop from '../models/Crop.js';
import CropPrice from '../models/CropPrice.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { getPagination } from '../utils/pagination.js';
import { serializeMarket, serializePrice } from '../utils/serializers.js';
import { slugify } from '../utils/slugify.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function assertUniqueMarket(name, state, district, excludeId = null) {
  const query = {
    name: { $regex: new RegExp(`^${escapeRegex(String(name).trim())}$`, 'i') },
    state: { $regex: new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i') },
    district: { $regex: new RegExp(`^${escapeRegex(String(district).trim())}$`, 'i') },
  };
  if (excludeId) query._id = { $ne: excludeId };
  const existing = await Market.findOne(query);
  if (existing) {
    throw new AppError('A market with this name already exists in the same district.', 409);
  }
}

export const getAllMarkets = asyncHandler(async (req, res) => {
  const { search = '', state = '', district = '', status = '', crop = '' } = req.query;
  const { page, limit, skip } = getPagination(req, 20);
  const sort = req.query.sort;

  const query = {};

  if (search) {
    const pattern = escapeRegex(search.trim());
    query.$or = [
      { name: { $regex: pattern, $options: 'i' } },
      { normalizedName: { $regex: pattern, $options: 'i' } },
      { city: { $regex: pattern, $options: 'i' } },
      { district: { $regex: pattern, $options: 'i' } },
      { state: { $regex: pattern, $options: 'i' } },
    ];
  }

  if (state) query.state = { $regex: new RegExp(`^${escapeRegex(state.trim())}$`, 'i') };
  if (district) query.district = { $regex: new RegExp(`^${escapeRegex(district.trim())}$`, 'i') };
  if (status === 'active') query.status = 'active';
  else if (status === 'inactive') query.status = 'inactive';

  if (crop) {
    let cropId = crop;
    if (!mongooseIdPattern.test(crop)) {
      const found = await Crop.findOne({ normalizedName: String(crop).toLowerCase() });
      if (!found) {
        throw new AppError('Crop not found.', 404);
      }
      cropId = found._id;
    }
    const marketIds = await CropPrice.distinct('market', { crop: cropId });
    query._id = { $in: marketIds };
  }

  const sortOption =
    sort === 'name:asc' ? { name: 1 } : sort === 'name:desc' ? { name: -1 } : { createdAt: -1 };

  const [markets, total] = await Promise.all([
    Market.find(query).sort(sortOption).skip(skip).limit(limit),
    Market.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      markets: markets.map(serializeMarket),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

export const getMarketById = asyncHandler(async (req, res) => {
  const market = await Market.findById(req.params.id);
  if (!market) {
    throw new AppError('Market not found.', 404);
  }

  const [latestPrice, cropCount] = await Promise.all([
    CropPrice.findOne({ market: market._id }).sort({ date: -1 }),
    CropPrice.distinct('crop', { market: market._id }).then((ids) => ids.length),
  ]);

  res.json({
    success: true,
    data: {
      market: serializeMarket(market),
      availability: {
        availableCropCount: cropCount,
        latestDataDate: latestPrice ? latestPrice.date : null,
        lastPriceUpdate: latestPrice ? latestPrice.updatedAt : null,
      },
    },
  });
});

export const getMarketOptions = asyncHandler(async (req, res) => {
  const markets = await Market.find({ status: 'active' })
    .select('name state district')
    .sort({ name: 1 });
  res.json({
    success: true,
    data: {
      markets: markets.map((market) => ({
        id: market._id.toString(),
        name: market.name,
        state: market.state,
        district: market.district,
      })),
    },
  });
});

export const getMarketStates = asyncHandler(async (req, res) => {
  const states = await Market.aggregate([
    { $group: { _id: { $toLower: '$state' }, state: { $first: '$state' }, districts: { $addToSet: '$district' }, markets: { $sum: 1 } } },
    { $project: { state: 1, districtCount: { $size: '$districts' }, marketCount: '$markets' } },
    { $sort: { state: 1 } },
  ]);

  res.json({
    success: true,
    data: {
      states: states.map((item) => ({
        state: item.state,
        districtCount: item.districtCount,
        marketCount: item.marketCount,
      })),
    },
  });
});

export const getDistrictsByState = asyncHandler(async (req, res) => {
  const statePattern = escapeRegex(req.params.state);
  const districts = await Market.aggregate([
    { $match: { state: { $regex: `^${statePattern}$`, $options: 'i' } } },
    { $group: { _id: { $toLower: '$district' }, district: { $first: '$district' }, markets: { $sum: 1 } } },
    { $project: { district: 1, marketCount: '$markets' } },
    { $sort: { district: 1 } },
  ]);

  if (districts.length === 0) {
    throw new AppError(`No districts found for state "${req.params.state}".`, 404);
  }

  res.json({
    success: true,
    data: {
      state: req.params.state,
      districts: districts.map((item) => ({ district: item.district, marketCount: item.marketCount })),
    },
  });
});

export const getMarketsByDistrict = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req, 50);
  const districtPattern = escapeRegex(req.params.district);

  const query = { district: { $regex: `^${districtPattern}$`, $options: 'i' } };
  if (req.query.state) {
    query.state = { $regex: `^${escapeRegex(req.query.state)}$`, $options: 'i' };
  }

  const [markets, total] = await Promise.all([
    Market.find(query).sort({ name: 1 }).skip(skip).limit(limit),
    Market.countDocuments(query),
  ]);

  if (total === 0) {
    throw new AppError(`No markets found for district "${req.params.district}".`, 404);
  }

  res.json({
    success: true,
    data: {
      markets: markets.map(serializeMarket),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

export const getMarketCrops = asyncHandler(async (req, res) => {
  const market = await Market.findById(req.params.id);
  if (!market) {
    throw new AppError('Market not found.', 404);
  }

  const crops = await CropPrice.aggregate([
    { $match: { market: market._id } },
    { $sort: { date: -1 } },
    { $group: { _id: '$crop', latest: { $first: '$$ROOT' } } },
    {
      $lookup: {
        from: 'crops',
        localField: '_id',
        foreignField: '_id',
        as: 'cropInfo',
      },
    },
    { $unwind: { path: '$cropInfo', preserveNullAndEmptyArrays: true } },
    { $sort: { 'cropInfo.name': 1 } },
  ]);

  res.json({
    success: true,
    data: {
      market: { id: market._id.toString(), name: market.name, state: market.state, district: market.district },
      crops: crops.map((item) => ({
        id: item._id ? item._id.toString() : null,
        name: item.cropInfo ? item.cropInfo.name : item.latest.commodity,
        category: item.cropInfo ? item.cropInfo.category || '' : '',
        latestPrice: {
          date: item.latest.date,
          minPrice: item.latest.minPrice,
          maxPrice: item.latest.maxPrice,
          modalPrice: item.latest.modalPrice,
          unit: item.latest.unit || 'Quintal',
          variety: item.latest.variety || null,
        },
      })),
    },
  });
});

export const getMarketPrices = asyncHandler(async (req, res) => {
  const market = await Market.findById(req.params.id);
  if (!market) {
    throw new AppError('Market not found.', 404);
  }

  const { crop = '', variety = '', fromDate = '', toDate = '' } = req.query;
  const { page, limit, skip } = getPagination(req, 50);

  const query = { market: market._id };

  if (crop) {
    let cropId = crop;
    if (!mongooseIdPattern.test(crop)) {
      const found = await Crop.findOne({ normalizedName: String(crop).toLowerCase() });
      if (!found) throw new AppError('Crop not found.', 404);
      cropId = found._id;
    }
    query.crop = cropId;
  }
  if (variety) query.variety = { $regex: escapeRegex(variety), $options: 'i' };
  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(`${fromDate}T00:00:00.000Z`);
    if (toDate) query.date.$lte = new Date(`${toDate}T23:59:59.999Z`);
  }

  const [prices, total] = await Promise.all([
    CropPrice.find(query).sort({ date: -1 }).skip(skip).limit(limit),
    CropPrice.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      market: { id: market._id.toString(), name: market.name, state: market.state, district: market.district },
      prices: prices.map(serializePrice),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

export const createMarket = asyncHandler(async (req, res) => {
  const { name, state, district } = req.body;
  if (!name || !state || !district) {
    throw new AppError('Market name, state and district are required.', 400);
  }
  await assertUniqueMarket(name, state, district);

  const market = await Market.create({
    name: String(name).trim(),
    slug: slugify(name),
    state: String(state).trim(),
    district: String(district).trim(),
    city: req.body.city || '',
    address: req.body.address || '',
    latitude: req.body.latitude ?? null,
    longitude: req.body.longitude ?? null,
    contactNumber: req.body.contactNumber || '',
    workingDays: req.body.workingDays || 'Monday - Saturday',
    openingTime: req.body.openingTime || '06:00',
    closingTime: req.body.closingTime || '18:00',
    source: 'admin',
    status: req.body.status || 'active',
  });

  res.status(201).json({
    success: true,
    message: 'Market created successfully.',
    data: { market: serializeMarket(market) },
  });
});

export const updateMarket = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const market = await Market.findById(id);
  if (!market) {
    throw new AppError('Market not found.', 404);
  }

  if (market.source === 'data.gov.in') {
    if (req.body.name || req.body.state || req.body.district) {
      throw new AppError(
        'This market is synchronized from the data.gov.in mandi dataset. Its name, state and district are source-controlled and cannot be changed.',
        400
      );
    }
  }

  if (req.body.name || req.body.state || req.body.district) {
    const nextName = req.body.name ?? market.name;
    const nextState = req.body.state ?? market.state;
    const nextDistrict = req.body.district ?? market.district;
    await assertUniqueMarket(nextName, nextState, nextDistrict, id);
  }

  const allowedFields = [
    'name',
    'state',
    'district',
    'city',
    'address',
    'latitude',
    'longitude',
    'contactNumber',
    'workingDays',
    'openingTime',
    'closingTime',
    'status',
  ];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      market[field] = req.body[field];
    }
  });

  await market.save();

  res.json({
    success: true,
    message: 'Market updated successfully.',
    data: { market: serializeMarket(market) },
  });
});

export const updateMarketStatus = asyncHandler(async (req, res) => {
  const market = await Market.findById(req.params.id);
  if (!market) {
    throw new AppError('Market not found.', 404);
  }

  market.status = req.body.status;
  await market.save();

  res.json({
    success: true,
    message: `Market ${market.status === 'active' ? 'activated' : 'deactivated'} successfully.`,
    data: { market: serializeMarket(market) },
  });
});

export const deleteMarket = asyncHandler(async (req, res) => {
  const market = await Market.findById(req.params.id);
  if (!market) {
    throw new AppError('Market not found.', 404);
  }

  if (market.source === 'data.gov.in') {
    throw new AppError(
      'This market is synchronized from the data.gov.in mandi dataset. Deactivate it instead of deleting.',
      400
    );
  }

  const priceCount = await CropPrice.countDocuments({ market: market._id });
  if (priceCount > 0) {
    throw new AppError(
      `This market has ${priceCount} historical price record(s). Deactivate it instead of deleting to preserve analytics data.`,
      400
    );
  }

  await market.deleteOne();

  res.json({ success: true, message: 'Market deleted successfully.' });
});

const mongooseIdPattern = /^[0-9a-fA-F]{24}$/;

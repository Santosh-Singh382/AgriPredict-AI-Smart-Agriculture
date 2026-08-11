import { Types } from 'mongoose';
import Crop from '../models/Crop.js';
import Market from '../models/Market.js';
import CropPrice from '../models/CropPrice.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { startOfDay, endOfDay, resolveRangeStart, resolveRangeEnd, monthLabel } from '../utils/dateRange.js';

const round = (value) => Math.round(value * 100) / 100;

const toObjectId = (value) => (Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : value);

const assertCropExists = async (cropId) => {
  if (!cropId) return;
  const exists = await Crop.exists({ _id: cropId });
  if (!exists) throw new AppError('Selected crop does not exist.', 400);
};

const assertMarketExists = async (marketId) => {
  if (!marketId) return;
  const exists = await Market.exists({ _id: marketId });
  if (!exists) throw new AppError('Selected market does not exist.', 400);
};

export const getAnalyticsSummary = asyncHandler(async (req, res) => {
  const today = startOfDay(new Date());
  const [totalCrops, totalMarkets, todayEntries, activeMarkets, totalPrices] = await Promise.all([
    Crop.countDocuments(),
    Market.countDocuments(),
    CropPrice.countDocuments({ date: { $gte: today, $lte: endOfDay(today) } }),
    Market.countDocuments({ status: 'active' }),
    CropPrice.countDocuments(),
  ]);

  res.json({
    success: true,
    data: { totalCrops, totalMarkets, todayEntries, activeMarkets, totalPrices },
  });
});

export const getCropPriceTrend = asyncHandler(async (req, res) => {
  const { crop = '', range = '30d' } = req.query;
  if (crop) await assertCropExists(crop);

  const start = startOfDay(resolveRangeStart(range, req.query.from));
  const end = resolveRangeEnd(req.query.to);

  const match = { date: { $gte: start, $lte: end } };
  if (crop) match.crop = toObjectId(crop);

  const results = await CropPrice.aggregate([
    { $match: match },
    {
      $group: {
        _id: { year: { $year: '$date' }, month: { $month: '$date' }, day: { $dayOfMonth: '$date' } },
        average: { $avg: '$modalPrice' },
        min: { $avg: '$minPrice' },
        max: { $avg: '$maxPrice' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
    {
      $project: {
        _id: 0,
        date: {
          $dateToString: { format: '%Y-%m-%d', date: { $dateFromParts: { year: '$_id.year', month: '$_id.month', day: '$_id.day' } } },
        },
        average: { $round: ['$average', 2] },
        min: { $round: ['$min', 2] },
        max: { $round: ['$max', 2] },
      },
    },
  ]);

  res.json({ success: true, data: { crop: crop || null, range, results } });
});

export const getMonthlyAverage = asyncHandler(async (req, res) => {
  const { crop = '' } = req.query;
  if (crop) await assertCropExists(crop);

  const start = startOfDay(resolveRangeStart('1y', req.query.from));
  const end = resolveRangeEnd(req.query.to);

  const match = { date: { $gte: start, $lte: end } };
  if (crop) match.crop = toObjectId(crop);

  const grouped = await CropPrice.aggregate([
    { $match: match },
    {
      $group: {
        _id: { year: { $year: '$date' }, month: { $month: '$date' } },
        average: { $avg: '$modalPrice' },
        max: { $avg: '$maxPrice' },
        min: { $avg: '$minPrice' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
    {
      $project: {
        _id: 0,
        year: '$_id.year',
        month: '$_id.month',
        average: { $round: ['$average', 2] },
      },
    },
  ]);

  const results = grouped.map((item) => ({
    ...item,
    label: `${monthLabel(item.month)} ${item.year}`,
  }));

  res.json({ success: true, data: { crop: crop || null, results } });
});

export const getYearlyTrend = asyncHandler(async (req, res) => {
  const { crop = '' } = req.query;
  if (crop) await assertCropExists(crop);

  const match = {};
  if (crop) match.crop = toObjectId(crop);

  const results = await CropPrice.aggregate([
    { $match: match },
    {
      $group: {
        _id: { year: { $year: '$date' } },
        average: { $avg: '$modalPrice' },
      },
    },
    { $sort: { '_id.year': 1 } },
    {
      $project: {
        _id: 0,
        year: '$_id.year',
        average: { $round: ['$average', 2] },
      },
    },
  ]);

  res.json({ success: true, data: { crop: crop || null, results } });
});

export const getMarketComparison = asyncHandler(async (req, res) => {
  const { crop = '' } = req.query;
  if (crop) await assertCropExists(crop);

  const start = startOfDay(resolveRangeStart('30d', req.query.from));
  const end = resolveRangeEnd(req.query.to);

  const match = { date: { $gte: start, $lte: end } };
  if (crop) match.crop = toObjectId(crop);

  const results = await CropPrice.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$market',
        average: { $avg: '$modalPrice' },
        latest: { $max: '$date' },
      },
    },
    {
      $lookup: {
        from: 'markets',
        localField: '_id',
        foreignField: '_id',
        as: 'market',
      },
    },
    { $unwind: '$market' },
    {
      $project: {
        _id: 0,
        marketId: '$_id',
        market: '$market.name',
        state: '$market.state',
        district: '$market.district',
        average: { $round: ['$average', 2] },
      },
    },
    { $sort: { average: -1 } },
  ]);

  res.json({ success: true, data: { crop: crop || null, results } });
});

export const getCropComparison = asyncHandler(async (req, res) => {
  const { market = '' } = req.query;
  if (market) await assertMarketExists(market);

  const start = startOfDay(resolveRangeStart('30d', req.query.from));
  const end = resolveRangeEnd(req.query.to);

  const match = { date: { $gte: start, $lte: end } };
  if (market) match.market = toObjectId(market);

  const results = await CropPrice.aggregate([
    { $match: match },
    { $group: { _id: '$crop', average: { $avg: '$modalPrice' } } },
    {
      $lookup: {
        from: 'crops',
        localField: '_id',
        foreignField: '_id',
        as: 'crop',
      },
    },
    { $unwind: '$crop' },
    {
      $project: {
        _id: 0,
        cropId: '$_id',
        crop: '$crop.name',
        category: '$crop.category',
        average: { $round: ['$average', 2] },
      },
    },
    { $sort: { average: -1 } },
  ]);

  res.json({ success: true, data: { market: market || null, results } });
});

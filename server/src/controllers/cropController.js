import Crop, { CROP_CATEGORIES, SEASONS, UNITS } from '../models/Crop.js';
import CropCategory from '../models/CropCategory.js';
import CropPrice from '../models/CropPrice.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { getPagination } from '../utils/pagination.js';
import { serializeCrop } from '../utils/serializers.js';
import { slugify } from '../utils/slugify.js';
import { uploadCropImage, deleteCropImage } from '../utils/cloudinaryUpload.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function assertUniqueCropName(name, excludeId = null) {
  const slug = slugify(name);
  const query = { slug };
  if (excludeId) query._id = { $ne: excludeId };
  const existing = await Crop.findOne(query);
  if (existing) {
    throw new AppError('A crop with this name already exists.', 409);
  }
}

async function assertNameFromDataset(name) {
  const normalized = String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  if (!normalized) throw new AppError('Crop name is required.', 400);

  const pattern = escapeRegex(normalized);
  const [inDataset, inExisting] = await Promise.all([
    CropPrice.exists({
      commodity: { $regex: `^${pattern}$`, $options: 'i' },
    }),
    Crop.findOne({
      normalizedName: normalized,
      source: 'data.gov.in',
    }),
  ]);

  if (!inDataset && !inExisting) {
    throw new AppError(
      `Crop name "${name}" does not exist in the data.gov.in mandi dataset. Only real commodities from the government dataset can be added as crops.`,
      400
    );
  }
}

export const getAllCrops = asyncHandler(async (req, res) => {
  const {
    search = '',
    category = '',
    season = '',
    status = '',
    state = '',
  } = req.query;
  const { page, limit, skip } = getPagination(req, 20);
  const sort = req.query.sort;

  const query = {};

  if (search) {
    const pattern = escapeRegex(search.trim());
    query.$or = [
      { name: { $regex: pattern, $options: 'i' } },
      { normalizedName: { $regex: pattern, $options: 'i' } },
      { scientificName: { $regex: pattern, $options: 'i' } },
      { variety: { $regex: pattern, $options: 'i' } },
      { varieties: { $regex: pattern, $options: 'i' } },
    ];
  }

  if (category) query.category = category;
  if (season) query.season = season;
  if (status === 'active') query.status = 'active';
  else if (status === 'inactive') query.status = 'inactive';

  if (state) {
    const pattern = escapeRegex(state.trim());
    const cropIds = await CropPrice.distinct('crop', {
      state: { $regex: pattern, $options: 'i' },
    });
    query._id = { $in: cropIds };
  }

  const sortOption =
    sort === 'name:asc' ? { name: 1 } : sort === 'name:desc' ? { name: -1 } : { createdAt: -1 };

  const [crops, total] = await Promise.all([
    Crop.find(query).sort(sortOption).skip(skip).limit(limit),
    Crop.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      crops: crops.map(serializeCrop),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

export const getCropById = asyncHandler(async (req, res) => {
  const crop = await Crop.findById(req.params.id);
  if (!crop) {
    throw new AppError('Crop not found.', 404);
  }

  const [states, latestPrice] = await Promise.all([
    CropPrice.distinct('state', { crop: crop._id }).then((states) => states.sort()),
    CropPrice.findOne({ crop: crop._id }).sort({ date: -1 }),
  ]);

  res.json({
    success: true,
    data: {
      crop: serializeCrop(crop),
      availability: {
        availableStates: states,
        marketCount: latestPrice
          ? await CropPrice.distinct('market', { crop: crop._id }).then((m) => m.length)
          : 0,
        latestPrice: latestPrice
          ? {
              date: latestPrice.date,
              minPrice: latestPrice.minPrice,
              maxPrice: latestPrice.maxPrice,
              modalPrice: latestPrice.modalPrice,
              unit: latestPrice.unit || 'Quintal',
              state: latestPrice.state,
              district: latestPrice.district,
              market: latestPrice.marketName,
            }
          : null,
      },
    },
  });
});

export const getCropOptions = asyncHandler(async (req, res) => {
  const crops = await Crop.find({ status: 'active' }).select('name').sort({ name: 1 });
  res.json({
    success: true,
    data: {
      crops: crops.map((crop) => ({ id: crop._id.toString(), name: crop.name })),
    },
  });
});

export const getCropVarieties = asyncHandler(async (req, res) => {
  const crop = await Crop.findById(req.params.id);
  if (!crop) {
    throw new AppError('Crop not found.', 404);
  }

  const priceVarieties = await CropPrice.distinct('variety', {
    crop: crop._id,
    variety: { $nin: [null, ''] },
  });

  const varieties = Array.from(
    new Set([...(crop.varieties || []), ...priceVarieties].filter(Boolean))
  ).sort();

  res.json({
    success: true,
    data: {
      cropId: crop._id.toString(),
      varieties,
      source: crop.source === 'data.gov.in' ? 'data.gov.in' : crop.source || 'admin',
    },
  });
});

export const getCropCategories = asyncHandler(async (req, res) => {
  const stored = await CropCategory.find().sort({ name: 1 }).lean();

  if (stored.length === 0) {
    res.json({
      success: true,
      data: {
        categories: CROP_CATEGORIES.map((name) => ({
          id: name,
          name,
          categorySource: 'reference',
          cropCount: 0,
        })),
      },
    });
    return;
  }

  const counts = await Crop.aggregate([
    { $group: { _id: { $toLower: '$category' }, count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((item) => [item._id, item.count]));

  res.json({
    success: true,
    data: {
      categories: stored.map((category) => ({
        id: category._id.toString(),
        name: category.name,
        categorySource: category.categorySource || 'admin',
        cropCount: countMap.get(category.name.toLowerCase()) || 0,
      })),
    },
  });
});

export const getCropSeasons = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      seasons: SEASONS.map((season) => ({
        value: season,
        source: 'reference',
      })),
    },
  });
});

export const createCrop = asyncHandler(async (req, res) => {
  const { name, ...rest } = req.body;
  const cleanName = String(name || '').trim();

  await assertNameFromDataset(cleanName);
  await assertUniqueCropName(cleanName);

  const categorySource = rest.categorySource || (rest.category ? 'admin' : 'unknown');
  const seasonSource = rest.seasonSource || (rest.season && rest.season !== 'unknown' ? 'admin' : 'unknown');

  const crop = await Crop.create({
    name: cleanName,
    slug: slugify(cleanName),
    category: rest.category || '',
    categorySource,
    varieties: Array.isArray(rest.varieties) ? rest.varieties.map((v) => String(v).trim()).filter(Boolean) : [],
    variety: rest.variety || '',
    season: rest.season || 'unknown',
    seasonSource,
    scientificName: rest.scientificName || '',
    description: rest.description || '',
    expectedHarvestDuration: rest.expectedHarvestDuration ?? 0,
    averageYield: rest.averageYield ?? 0,
    unit: rest.unit || 'Quintal',
    source: 'admin',
    sourceDataset: 'Crop database (admin added from data.gov.in dataset)',
    status: rest.status || 'active',
  });

  res.status(201).json({
    success: true,
    message: 'Crop created successfully.',
    data: { crop: serializeCrop(crop) },
  });
});

export const updateCrop = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const crop = await Crop.findById(id);
  if (!crop) {
    throw new AppError('Crop not found.', 404);
  }

  if (req.body.name) {
    if (crop.source === 'data.gov.in') {
      throw new AppError(
        'This crop comes from the data.gov.in mandi dataset. Its name is source-controlled and cannot be changed.',
        400
      );
    }
    await assertNameFromDataset(req.body.name);
    await assertUniqueCropName(req.body.name, id);
    crop.name = String(req.body.name).trim();
  }

  const allowedFields = [
    'category',
    'categorySource',
    'varieties',
    'variety',
    'season',
    'seasonSource',
    'scientificName',
    'description',
    'expectedHarvestDuration',
    'averageYield',
    'unit',
    'status',
  ];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      if (field === 'varieties' && Array.isArray(req.body[field])) {
        crop[field] = req.body[field].map((v) => String(v).trim()).filter(Boolean);
      } else {
        crop[field] = req.body[field];
      }
    }
  });

  if (crop.category && req.body.categorySource === undefined && (crop.categorySource === '' || crop.categorySource === 'unknown')) {
    crop.categorySource = 'admin';
  }
  if (
    crop.season &&
    crop.season !== 'unknown' &&
    req.body.seasonSource === undefined &&
    (crop.seasonSource === '' || crop.seasonSource === 'unknown')
  ) {
    crop.seasonSource = 'admin';
  }

  await crop.save();

  res.json({
    success: true,
    message: 'Crop updated successfully.',
    data: { crop: serializeCrop(crop) },
  });
});

export const updateCropStatus = asyncHandler(async (req, res) => {
  const crop = await Crop.findById(req.params.id);
  if (!crop) {
    throw new AppError('Crop not found.', 404);
  }

  crop.status = req.body.status;
  await crop.save();

  res.json({
    success: true,
    message: `Crop ${crop.status === 'active' ? 'activated' : 'deactivated'} successfully.`,
    data: { crop: serializeCrop(crop) },
  });
});

export const uploadCropImageHandler = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please provide a crop image.', 400);
  }

  const crop = await Crop.findById(req.params.id);
  if (!crop) {
    throw new AppError('Crop not found.', 404);
  }

  const previous = crop.image;
  const previousProvider = crop.imageProvider;
  const previousPublicId = crop.imagePublicId;

  const uploaded = await uploadCropImage(req.file);

  crop.image = uploaded.url;
  crop.imageProvider = uploaded.provider;
  crop.imagePublicId = uploaded.publicId || '';
  await crop.save({ validateBeforeSave: false });

  if (previous && previous !== uploaded.url) {
    await deleteCropImage(previous, previousProvider, previousPublicId);
  }

  res.json({
    success: true,
    message: 'Crop image uploaded successfully.',
    data: { crop: serializeCrop(crop) },
  });
});

export const deleteCrop = asyncHandler(async (req, res) => {
  const crop = await Crop.findById(req.params.id);
  if (!crop) {
    throw new AppError('Crop not found.', 404);
  }

  if (crop.source === 'data.gov.in') {
    throw new AppError(
      'This crop is derived from the data.gov.in mandi dataset. Deactivate it instead of deleting.',
      400
    );
  }

  const priceCount = await CropPrice.countDocuments({ crop: crop._id });
  if (priceCount > 0) {
    throw new AppError(
      `This crop has ${priceCount} historical price record(s). Deactivate it instead of deleting to preserve analytics data.`,
      400
    );
  }

  if (crop.image) {
    await deleteCropImage(crop.image, crop.imageProvider, crop.imagePublicId);
  }

  await crop.deleteOne();

  res.json({ success: true, message: 'Crop deleted successfully.' });
});

export const createCropCategory = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw new AppError('Category name is required.', 400);

  const existing = await CropCategory.findOne({ name });
  if (existing) throw new AppError('A category with this name already exists.', 409);

  const category = await CropCategory.create({
    name,
    categorySource: req.body.categorySource || 'admin',
  });

  res.status(201).json({
    success: true,
    message: 'Category created successfully.',
    data: { category: { id: category._id.toString(), name: category.name, categorySource: category.categorySource } },
  });
});

export const updateCropCategory = asyncHandler(async (req, res) => {
  const category = await CropCategory.findById(req.params.id);
  if (!category) throw new AppError('Category not found.', 404);

  if (req.body.name) {
    const name = String(req.body.name).trim();
    const existing = await CropCategory.findOne({ name, _id: { $ne: category._id } });
    if (existing) throw new AppError('A category with this name already exists.', 409);
    category.name = name;
  }
  if (req.body.categorySource) category.categorySource = req.body.categorySource;

  await category.save();

  res.json({
    success: true,
    message: 'Category updated successfully.',
    data: { category: { id: category._id.toString(), name: category.name, categorySource: category.categorySource } },
  });
});

export const deleteCropCategory = asyncHandler(async (req, res) => {
  const category = await CropCategory.findById(req.params.id);
  if (!category) throw new AppError('Category not found.', 404);

  const inUse = await Crop.exists({ category: category.name });
  if (inUse) {
    throw new AppError(
      `Category "${category.name}" is assigned to at least one crop. Reassign those crops first.`,
      400
    );
  }

  await category.deleteOne();

  res.json({ success: true, message: 'Category deleted successfully.' });
});

export { UNITS };

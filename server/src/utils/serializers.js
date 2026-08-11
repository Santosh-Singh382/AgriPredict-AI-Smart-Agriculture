export function serializeCrop(crop) {
  if (!crop) return null;
  return {
    id: crop._id.toString(),
    name: crop.name,
    slug: crop.slug,
    normalizedName: crop.normalizedName || '',
    scientificName: crop.scientificName || '',
    category: crop.category,
    categorySource: crop.categorySource || 'unknown',
    variety: crop.variety || '',
    varieties: crop.varieties || [],
    season: crop.season || 'unknown',
    seasonSource: crop.seasonSource || 'unknown',
    source: crop.source || '',
    sourceDataset: crop.sourceDataset || '',
    description: crop.description || '',
    image: crop.image || '',
    imageProvider: crop.imageProvider || 'local',
    expectedHarvestDuration: crop.expectedHarvestDuration || 0,
    averageYield: crop.averageYield || 0,
    unit: crop.unit || 'Quintal',
    status: crop.status,
    createdAt: crop.createdAt,
    updatedAt: crop.updatedAt,
  };
}

export function serializeMarket(market) {
  if (!market) return null;
  return {
    id: market._id.toString(),
    name: market.name,
    slug: market.slug,
    normalizedName: market.normalizedName || '',
    state: market.state,
    district: market.district,
    city: market.city || '',
    address: market.address || '',
    latitude: market.latitude ?? null,
    longitude: market.longitude ?? null,
    contactNumber: market.contactNumber || '',
    workingDays: market.workingDays || 'Monday - Saturday',
    openingTime: market.openingTime || '06:00',
    closingTime: market.closingTime || '18:00',
    source: market.source || '',
    sourceDataset: market.sourceDataset || '',
    status: market.status,
    createdAt: market.createdAt,
    updatedAt: market.updatedAt,
  };
}

export function serializePrice(price) {
  if (!price) return null;
  return {
    id: price._id.toString(),
    crop: price.crop
      ? typeof price.crop === 'object'
        ? { id: price.crop._id.toString(), name: price.crop.name }
        : price.crop.toString()
      : null,
    commodity: price.commodity || '',
    variety: price.variety || null,
    market: price.market
      ? typeof price.market === 'object'
        ? {
            id: price.market._id.toString(),
            name: price.market.name,
            state: price.market.state,
            district: price.market.district,
          }
        : price.market.toString()
      : null,
    marketName: price.marketName || '',
    state: price.state || '',
    district: price.district || '',
    date: price.date,
    minPrice: price.minPrice,
    maxPrice: price.maxPrice,
    modalPrice: price.modalPrice,
    unit: price.unit || 'Quintal',
    source: price.source || '',
    sourceDataset: price.sourceDataset || '',
    sourceRecordId: price.sourceRecordId || null,
    remarks: price.remarks || '',
    createdAt: price.createdAt,
    updatedAt: price.updatedAt,
  };
}

export function serializePrediction(prediction) {
  if (!prediction) return null;
  const resolveRef = (value) => {
    if (!value) return null;
    if (typeof value === 'object' && value._id) {
      return { id: value._id.toString(), name: value.name || '' };
    }
    return value.toString();
  };
  return {
    id: prediction._id.toString(),
    user: prediction.user ? prediction.user.toString() : null,
    crop: resolveRef(prediction.crop),
    market: resolveRef(prediction.market),
    cropName: prediction.cropName || '',
    marketName: prediction.marketName || '',
    state: prediction.state || '',
    district: prediction.district || '',
    predictionDate: prediction.predictionDate,
    predictedPrice: prediction.predictedPrice,
    unit: prediction.unit || 'Quintal',
    trend: prediction.trend,
    reliabilityScore: prediction.reliabilityScore,
    modelName: prediction.modelName || '',
    modelVersion: prediction.modelVersion || '',
    recentAverage: prediction.recentAverage ?? null,
    expectedRange: prediction.expectedRange || null,
    historyAvailable: prediction.historyAvailable || 0,
    forecastDays: prediction.forecastDays || 0,
    forecast: (prediction.forecast || []).map((item) => ({
      date: item.date,
      predictedPrice: item.predictedPrice,
    })),
    weatherSnapshot: prediction.weatherSnapshot ?? null,
    weatherRiskLevel: prediction.weatherRiskLevel || '',
    weatherSummary: prediction.weatherSummary || '',
    actualPrice: prediction.actualPrice ?? null,
    actualError: prediction.actualError ?? null,
    createdAt: prediction.createdAt,
    updatedAt: prediction.updatedAt,
  };
}

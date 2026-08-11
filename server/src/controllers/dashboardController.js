import { asyncHandler } from '../utils/asyncHandler.js';
import Crop from '../models/Crop.js';
import Market from '../models/Market.js';
import CropPrice from '../models/CropPrice.js';
import Prediction from '../models/Prediction.js';
import { serializePrediction } from '../utils/serializers.js';
import { startOfDay } from '../utils/dateRange.js';

/**
 * Real-data dashboard aggregator.
 *
 * Recent activity and notifications are assembled exclusively from genuine
 * user actions (their prediction history) and genuine weather alerts for the
 * user's location. No placeholder or fabricated entries are returned.
 */

function relativeTime(date) {
  if (!date) return '';
  const diffMs = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function severityLabel(severity) {
  const labels = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
  return labels[severity] || severity || '';
}

async function fetchWeatherAlertsForUser(user) {
  if (!user.state && !user.district) return [];
  try {
    const { getWeatherAlerts } = await import('../services/weather/weatherService.js');
    const { alerts } = await getWeatherAlerts({
      state: user.state || '',
      district: user.district || '',
    });
    return (alerts || []).map((alert) => ({
      id: `weather-${alert.type}-${alert.validFrom}`,
      type: 'weather',
      severity: alert.severity,
      title: severityLabel(alert.severity),
      description: alert.message,
      meta: alert.location,
      time: relativeTime(alert.validFrom),
      date: alert.validFrom,
      read: false,
    }));
  } catch {
    return [];
  }
}

export const getDashboard = asyncHandler(async (req, res) => {
  const userQuery = req.user.role === 'admin' ? {} : { user: req.user._id };
  const startMonth = new Date();
  startMonth.setDate(1);
  startMonth.setHours(0, 0, 0, 0);

  const [recentPredictions, totalPredictions, forecastsThisMonth, totalCrops, totalMarkets, totalPriceRecords, weatherNotifications] =
    await Promise.all([
      Prediction.find(userQuery)
        .populate([{ path: 'crop', select: 'name' }, { path: 'market', select: 'name' }])
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Prediction.countDocuments(userQuery),
      Prediction.countDocuments({ ...userQuery, forecastDays: { $gt: 0 }, createdAt: { $gte: startMonth } }),
      Crop.countDocuments({ status: 'active' }),
      Market.countDocuments({ status: 'active' }),
      CropPrice.countDocuments(),
      fetchWeatherAlertsForUser(req.user),
    ]);

  const activeMarkets = totalMarkets;

  const recentActivity = recentPredictions.map((prediction) => {
    const isForecast = (prediction.forecastDays || 0) > 0;
    return {
      id: prediction._id.toString(),
      type: 'prediction',
      title: isForecast
        ? `Forecasted ${prediction.cropName || 'crop'} prices for ${prediction.forecastDays} day(s)`
        : `Predicted ${prediction.cropName || 'crop'} prices`,
      meta: prediction.marketName || prediction.market?.name || '',
      time: relativeTime(prediction.createdAt),
      date: prediction.createdAt,
      link: '/predictions',
    };
  });

  const activity = [...recentActivity, ...weatherNotifications].slice(0, 8);
  activity.sort((a, b) => new Date(b.date || b.time) - new Date(a.date || a.time));

  const latestPrediction = recentPredictions[0];

  res.json({
    success: true,
    data: {
      stats: {
        totalPredictions,
        forecastsThisMonth,
        totalCrops,
        totalMarkets,
        totalPriceRecords,
        activeMarkets,
      },
      latestPrediction: latestPrediction ? serializePrediction(latestPrediction) : null,
      recentActivity: activity,
      notifications: weatherNotifications.slice(0, 6),
    },
  });
});

/**
 * Public platform stats for the landing page. Real counts only - the values
 * shown are always derived from the database, never hardcoded.
 */
export const getPublicStats = asyncHandler(async (req, res) => {
  const [totalCrops, totalMarkets, totalPrices, activeMarkets, statesCovered, districtsCovered] =
    await Promise.all([
      Crop.countDocuments({ status: 'active' }),
      Market.countDocuments({ status: 'active' }),
      CropPrice.countDocuments(),
      Market.countDocuments({ status: 'active' }),
      Market.distinct('state'),
      Market.distinct('district'),
    ]);

  res.json({
    success: true,
    data: {
      totalCrops,
      totalMarkets,
      totalPrices,
      activeMarkets,
      statesCovered: statesCovered.length,
      districtsCovered: districtsCovered.length,
    },
  });
});

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import { uploadCsv } from '../middlewares/fileUpload.js';
import { importLimiter } from '../middlewares/rateLimiter.js';
import {
  createPriceValidator,
  updatePriceValidator,
  historyQueryValidator,
  priceSyncValidator,
} from '../validators/priceValidator.js';
import { resourceIdValidator } from '../validators/cropValidator.js';
import {
  getAllPrices,
  getPriceById,
  createPrice,
  updatePrice,
  deletePrice,
  getCurrentPrice,
  getHistory,
  importPrices,
  syncPrices,
} from '../controllers/priceController.js';
import {
  getAllImportRuns,
  getImportRunById,
} from '../controllers/importRunController.js';
import {
  getAnalyticsSummary,
  getCropPriceTrend,
  getMonthlyAverage,
  getYearlyTrend,
  getMarketComparison,
  getCropComparison,
} from '../controllers/analyticsController.js';

const router = Router();

router.get('/', getAllPrices);
router.get('/current', getCurrentPrice);
router.get('/history', historyQueryValidator, validate, getHistory);
router.get('/analytics/summary', getAnalyticsSummary);
router.get('/analytics/trend', getCropPriceTrend);
router.get('/analytics/monthly-average', getMonthlyAverage);
router.get('/analytics/yearly', getYearlyTrend);
router.get('/analytics/market-comparison', getMarketComparison);
router.get('/analytics/crop-comparison', getCropComparison);
router.get('/import-runs', protect, authorize('admin'), getAllImportRuns);
router.get('/import-runs/:id', protect, authorize('admin'), getImportRunById);
router.get('/:id', resourceIdValidator, validate, getPriceById);

router.use(protect, authorize('admin'));

router.post('/', createPriceValidator, validate, createPrice);
router.put('/:id', resourceIdValidator, validate, updatePriceValidator, validate, updatePrice);
router.delete('/:id', resourceIdValidator, validate, deletePrice);
router.post('/import', importLimiter, uploadCsv, importPrices);
router.post('/sync', priceSyncValidator, validate, syncPrices);

export default router;

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  createMarketValidator,
  updateMarketValidator,
  updateMarketStatusValidator,
} from '../validators/marketValidator.js';
import { resourceIdValidator } from '../validators/cropValidator.js';
import {
  getAllMarkets,
  getMarketById,
  getMarketOptions,
  getMarketStates,
  getDistrictsByState,
  getMarketsByDistrict,
  getMarketCrops,
  getMarketPrices,
  createMarket,
  updateMarket,
  updateMarketStatus,
  deleteMarket,
} from '../controllers/marketController.js';

const router = Router();

router.get('/', getAllMarkets);
router.get('/options', getMarketOptions);
router.get('/states', getMarketStates);
router.get('/states/:state', getDistrictsByState);
router.get('/districts/:district', getMarketsByDistrict);
router.get('/:id', resourceIdValidator, validate, getMarketById);
router.get('/:id/crops', resourceIdValidator, validate, getMarketCrops);
router.get('/:id/prices', resourceIdValidator, validate, getMarketPrices);

router.use(protect, authorize('admin'));

router.post('/', createMarketValidator, validate, createMarket);
router.put('/:id', resourceIdValidator, validate, updateMarketValidator, validate, updateMarket);
router.patch('/:id/status', resourceIdValidator, validate, updateMarketStatusValidator, validate, updateMarketStatus);
router.delete('/:id', resourceIdValidator, validate, deleteMarket);

export default router;

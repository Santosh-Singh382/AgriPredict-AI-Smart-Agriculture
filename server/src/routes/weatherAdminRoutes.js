import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  weatherConfigBodyValidator,
  weatherHistoryActionValidator,
  weatherTrainActionValidator,
} from '../validators/weatherValidator.js';
import {
  getConfig,
  updateConfig,
  backfillHistory,
  getModelComparison,
  trainWeatherModels,
} from '../controllers/weatherAdminController.js';

const router = Router();

router.use(protect);
router.use(authorize('admin'));

router.get('/config', getConfig);
router.put('/config', weatherConfigBodyValidator, validate, updateConfig);
router.post('/backfill', weatherHistoryActionValidator, validate, backfillHistory);
router.get('/models', getModelComparison);
router.post('/train', weatherTrainActionValidator, validate, trainWeatherModels);

export default router;
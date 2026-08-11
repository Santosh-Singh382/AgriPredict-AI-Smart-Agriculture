import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  currentWeatherValidator,
  forecastQueryValidator,
  historyQueryValidator,
  weatherImpactBodyValidator,
} from '../validators/weatherValidator.js';
import {
  getCurrent,
  getForecastDays,
  getHistory,
  getAlerts,
  getImpact,
} from '../controllers/weatherController.js';

const router = Router();

router.use(protect);

router.get('/current', currentWeatherValidator, validate, getCurrent);
router.get('/forecast', forecastQueryValidator, validate, getForecastDays);
router.get('/history', historyQueryValidator, validate, getHistory);
router.get('/alerts', currentWeatherValidator, validate, getAlerts);
router.post('/impact', weatherImpactBodyValidator, validate, getImpact);

export default router;
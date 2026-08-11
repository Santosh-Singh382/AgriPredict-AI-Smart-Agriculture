import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  predictValidator,
  forecastValidator,
  predictionIdValidator,
  cropIdValidator,
  historyQueryValidator,
} from '../validators/predictionValidator.js';
import {
  predictPrice,
  forecastPrice,
  getHistory,
  getPredictionById,
  getPredictionsByCrop,
} from '../controllers/predictionController.js';

const router = Router();

router.use(protect);

router.post('/predict', predictValidator, validate, predictPrice);
router.post('/forecast', forecastValidator, validate, forecastPrice);
router.get('/history', historyQueryValidator, validate, getHistory);
router.get('/crop/:cropId', cropIdValidator, validate, getPredictionsByCrop);
router.get('/:id', predictionIdValidator, validate, getPredictionById);

export default router;

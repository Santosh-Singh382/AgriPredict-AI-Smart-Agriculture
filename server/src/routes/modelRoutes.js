import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import { getModelInfo, retrainModel, getModelStats } from '../controllers/modelController.js';

const router = Router();

router.use(protect);
router.use(authorize('admin'));

router.get('/model', getModelInfo);
router.get('/stats', getModelStats);
router.post('/retrain', retrainModel);

export default router;

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import { uploadCropImage } from '../middlewares/fileUpload.js';
import {
  createCropValidator,
  updateCropValidator,
  updateCropStatusValidator,
  createCropCategoryValidator,
  updateCropCategoryValidator,
  resourceIdValidator,
} from '../validators/cropValidator.js';
import {
  getAllCrops,
  getCropById,
  getCropOptions,
  getCropVarieties,
  getCropCategories,
  getCropSeasons,
  createCrop,
  updateCrop,
  updateCropStatus,
  uploadCropImageHandler,
  deleteCrop,
  createCropCategory,
  updateCropCategory,
  deleteCropCategory,
} from '../controllers/cropController.js';

const router = Router();

router.get('/', getAllCrops);
router.get('/options', getCropOptions);
router.get('/categories', getCropCategories);
router.get('/seasons', getCropSeasons);
router.get('/:id', resourceIdValidator, validate, getCropById);
router.get('/:id/varieties', resourceIdValidator, validate, getCropVarieties);

router.use(protect, authorize('admin'));

router.post('/', createCropValidator, validate, createCrop);
router.put('/:id', resourceIdValidator, validate, updateCropValidator, validate, updateCrop);
router.patch('/:id/status', resourceIdValidator, validate, updateCropStatusValidator, validate, updateCropStatus);
router.post('/:id/image', resourceIdValidator, validate, uploadCropImage, uploadCropImageHandler);
router.delete('/:id', resourceIdValidator, validate, deleteCrop);
router.post('/categories', createCropCategoryValidator, validate, createCropCategory);
router.put('/categories/:id', resourceIdValidator, validate, updateCropCategoryValidator, validate, updateCropCategory);
router.delete('/categories/:id', resourceIdValidator, validate, deleteCropCategory);

export default router;

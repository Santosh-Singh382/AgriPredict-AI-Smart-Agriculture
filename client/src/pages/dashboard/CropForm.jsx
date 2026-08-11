import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, Sprout, Upload, X } from 'lucide-react';
import {
  fetchCropById,
  createCrop,
  updateCrop,
  uploadCropImage,
  clearCropsError,
  clearCropsMessage,
  selectCrops,
} from '../../redux/slices/cropSlice.js';
import { CROP_CATEGORIES, SEASONS, UNITS } from '../../constants/agri.js';
import { getErrorMessage } from '../../utils/helpers.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import TextField from '../../components/common/TextField.jsx';
import SelectField from '../../components/common/SelectField.jsx';
import Button from '../../components/common/Button.jsx';
import FormCard from '../../components/admin/FormCard.jsx';
import ImageUploader from '../../components/admin/ImageUploader.jsx';
import FullScreenLoader from '../../components/common/FullScreenLoader.jsx';

const cropSchema = z.object({
  name: z
    .string()
    .min(2, 'Crop name must be at least 2 characters')
    .max(100, 'Crop name cannot exceed 100 characters'),
  scientificName: z.string().max(150, 'Scientific name cannot exceed 150 characters'),
  category: z.string().min(1, 'Please select a category'),
  variety: z.string().max(100, 'Variety cannot exceed 100 characters'),
  season: z.string(),
  description: z.string().max(1000, 'Description cannot exceed 1000 characters'),
  expectedHarvestDuration: z.coerce
    .number()
    .min(0, 'Cannot be negative')
    .max(3650, 'Too large')
    .optional(),
  averageYield: z.coerce.number().min(0, 'Cannot be negative').max(100000, 'Too large').optional(),
  unit: z.string(),
  status: z.enum(['active', 'inactive']),
});

export default function CropForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? 'Edit Crop' : 'Add Crop');

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { current, status, actionStatus, actionError, lastMessage } = useSelector(selectCrops);

  const [imageLoading, setImageLoading] = useState(false);
  const [createImage, setCreateImage] = useState(null);
  const [createImagePreview, setCreateImagePreview] = useState('');
  const selectedFileRef = useRef(null);
  const prevActionStatus = useRef(actionStatus);

  const defaultValues = {
    name: '',
    scientificName: '',
    category: '',
    variety: '',
    season: 'All Seasons',
    description: '',
    expectedHarvestDuration: undefined,
    averageYield: undefined,
    unit: 'Quintal',
    status: 'active',
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(cropSchema),
    defaultValues,
  });

  useEffect(() => {
    if (isEdit) {
      dispatch(fetchCropById(id));
    }
  }, [dispatch, id, isEdit]);

  useEffect(() => {
    if (actionError) {
      toast.error(actionError);
      dispatch(clearCropsError());
    }
  }, [actionError, dispatch]);

  useEffect(() => {
    if (prevActionStatus.current === 'loading' && actionStatus === 'succeeded') {
      if (lastMessage) toast.success(lastMessage);
      dispatch(clearCropsMessage());
    }
    prevActionStatus.current = actionStatus;
  }, [actionStatus, lastMessage, dispatch]);

  useEffect(() => {
    if (isEdit && current && current.id === id) {
      reset({
        name: current.name || '',
        scientificName: current.scientificName || '',
        category: current.category || '',
        variety: current.variety || '',
        season: current.season || 'All Seasons',
        description: current.description || '',
        expectedHarvestDuration: current.expectedHarvestDuration || undefined,
        averageYield: current.averageYield || undefined,
        unit: current.unit || 'Quintal',
        status: current.status || 'active',
      });
    }
  }, [current, id, isEdit, reset]);

  const handleUploadImage = async (file) => {
    const formData = new FormData();
    formData.append('image', file);
    try {
      setImageLoading(true);
      const result = await dispatch(uploadCropImage({ id, formData })).unwrap();
      toast.success(result.message || 'Crop image uploaded successfully.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setImageLoading(false);
    }
  };

  const handleCreateImageSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setCreateImage(file);
    if (createImagePreview) URL.revokeObjectURL(createImagePreview);
    setCreateImagePreview(URL.createObjectURL(file));
  };

  const clearCreateImage = () => {
    setCreateImage(null);
    if (createImagePreview) URL.revokeObjectURL(createImagePreview);
    setCreateImagePreview('');
    if (selectedFileRef.current) selectedFileRef.current.value = '';
  };

  const onSubmit = async (values) => {
    const payload = {
      ...values,
      expectedHarvestDuration: values.expectedHarvestDuration ?? 0,
      averageYield: values.averageYield ?? 0,
    };

    try {
      if (isEdit) {
        await dispatch(updateCrop({ id, data: payload })).unwrap();
        toast.success('Crop updated successfully.');
      } else {
        const result = await dispatch(createCrop(payload)).unwrap();
        toast.success(result.message || 'Crop created successfully.');
        if (createImage) {
          const formData = new FormData();
          formData.append('image', createImage);
          await dispatch(uploadCropImage({ id: result.crop.id, formData })).unwrap();
          toast.success('Crop image uploaded successfully.');
        }
      }
      navigate('/admin/crops');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  if (isEdit && status === 'loading' && !current) {
    return <FullScreenLoader />;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/crops"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
        >
          <ArrowLeft size={16} />
          Back to crops
        </Link>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {isEdit ? 'Edit Crop' : 'Add Crop'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {isEdit
            ? 'Update the details of this crop.'
            : 'Create a new crop to use across price entries and analytics.'}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        <FormCard title="Crop Information" description="Basic details about the crop.">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <TextField
                label="Crop name"
                icon={Sprout}
                error={errors.name?.message}
                autoComplete="off"
                {...register('name')}
              />
            </div>
            <TextField
              label="Scientific name"
              error={errors.scientificName?.message}
              autoComplete="off"
              {...register('scientificName')}
            />
            <SelectField label="Category" error={errors.category?.message} {...register('category')}>
              <option value="">Select a category</option>
              {CROP_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Variety"
              error={errors.variety?.message}
              autoComplete="off"
              {...register('variety')}
            />
            <SelectField label="Season" error={errors.season?.message} {...register('season')}>
              {SEASONS.map((season) => (
                <option key={season} value={season}>
                  {season}
                </option>
              ))}
            </SelectField>
            <div className="sm:col-span-2">
              <TextField
                label="Description"
                error={errors.description?.message}
                autoComplete="off"
                {...register('description')}
              />
            </div>
          </div>
        </FormCard>

        <FormCard title="Production Details" description="Harvest, yield, and measurement unit.">
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField
              label="Expected harvest duration (days)"
              type="number"
              error={errors.expectedHarvestDuration?.message}
              {...register('expectedHarvestDuration')}
            />
            <TextField
              label="Average yield"
              type="number"
              step="any"
              error={errors.averageYield?.message}
              {...register('averageYield')}
            />
            <SelectField label="Unit" error={errors.unit?.message} {...register('unit')}>
              {UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </SelectField>
          </div>
        </FormCard>

        <FormCard title="Crop Image" description="Upload a representative image for this crop.">
          {isEdit ? (
            <ImageUploader
              currentImage={current?.image}
              onUpload={handleUploadImage}
              loading={imageLoading}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <span className="label-base">Crop image</span>
                <label className="btn-outline cursor-pointer text-sm">
                  <Upload size={14} />
                  Choose image
                  <input
                    ref={selectedFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleCreateImageSelect}
                  />
                </label>
                <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                  The image will be uploaded after the crop is created.
                </p>
              </div>
              {createImagePreview && (
                <div className="relative overflow-hidden rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                  <img
                    src={createImagePreview}
                    alt="Crop preview"
                    className="aspect-video w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={clearCreateImage}
                    aria-label="Remove selected image"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white transition-colors hover:bg-red-600"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          )}
        </FormCard>

        <FormCard title="Availability" description="Control whether this crop is active.">
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField label="Status" error={errors.status?.message} {...register('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectField>
          </div>
        </FormCard>

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <Button variant="outline" onClick={() => navigate('/admin/crops')} disabled={actionStatus === 'loading'}>
            Cancel
          </Button>
          <Button type="submit" icon={Save} loading={actionStatus === 'loading'} size="lg">
            {isEdit ? 'Update Crop' : 'Create Crop'}
          </Button>
        </div>
      </form>
    </div>
  );
}

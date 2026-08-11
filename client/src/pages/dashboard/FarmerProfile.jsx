import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Sprout, Ruler, Droplets, Mountain, TrendingUp, MapPin } from 'lucide-react';
import TextField from '../../components/common/TextField.jsx';
import SelectField from '../../components/common/SelectField.jsx';
import Button from '../../components/common/Button.jsx';
import { useProfile } from '../../hooks/useProfile.js';
import {
  LAND_UNIT_OPTIONS,
  SOIL_TYPE_OPTIONS,
  IRRIGATION_TYPE_OPTIONS,
} from '../../constants/profile.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const farmerSchema = z.object({
  landArea: z.coerce
    .number({ message: 'Land area must be a number' })
    .min(0, 'Land area cannot be negative')
    .max(100000, 'Land area is too large'),
  landUnit: z.string(),
  soilType: z.string(),
  irrigationType: z.string(),
  farmingExperience: z.coerce
    .number({ message: 'Experience must be a number' })
    .min(0, 'Experience cannot be negative')
    .max(100, 'Experience cannot exceed 100 years'),
  primaryCrop: z.string().max(60, 'Primary crop cannot exceed 60 characters'),
  secondaryCrop: z.string().max(60, 'Secondary crop cannot exceed 60 characters'),
  farmLatitude: z
    .string()
    .refine((value) => value === '' || (Number(value) >= -90 && Number(value) <= 90), {
      message: 'Latitude must be between -90 and 90',
    }),
  farmLongitude: z
    .string()
    .refine((value) => value === '' || (Number(value) >= -180 && Number(value) <= 180), {
      message: 'Longitude must be between -180 and 180',
    }),
});

export default function FarmerProfile() {
  useDocumentTitle('Farm Details');
  const { profile, update, updateStatus, error, clearError } = useProfile();
  const fp = profile?.farmerProfile || {};

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(farmerSchema),
    defaultValues: {
      landArea: fp.landArea ?? 0,
      landUnit: fp.landUnit || 'Acres',
      soilType: fp.soilType || '',
      irrigationType: fp.irrigationType || '',
      farmingExperience: fp.farmingExperience ?? 0,
      primaryCrop: fp.primaryCrop || '',
      secondaryCrop: fp.secondaryCrop || '',
      farmLatitude: fp.farmLatitude ?? '',
      farmLongitude: fp.farmLongitude ?? '',
    },
  });

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const onSubmit = async (values) => {
    const farmerProfile = {
      landArea: Number(values.landArea) || 0,
      landUnit: values.landUnit,
      soilType: values.soilType,
      irrigationType: values.irrigationType,
      farmingExperience: Number(values.farmingExperience) || 0,
      primaryCrop: values.primaryCrop,
      secondaryCrop: values.secondaryCrop,
      farmLatitude: values.farmLatitude === '' ? null : Number(values.farmLatitude),
      farmLongitude: values.farmLongitude === '' ? null : Number(values.farmLongitude),
    };
    try {
      await update({ farmerProfile }).unwrap();
      toast.success('Farm details updated successfully');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update farm details');
    }
  };

  const isLoading = updateStatus === 'loading';

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card space-y-6 p-6 sm:p-8">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Farm Details
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tell us about your land, soil and farming practices for personalised insights.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Land area"
              type="number"
              step="0.01"
              min="0"
              icon={Ruler}
              error={errors.landArea?.message}
              {...register('landArea')}
            />
            <SelectField label="Land unit" error={errors.landUnit?.message} {...register('landUnit')}>
              {LAND_UNIT_OPTIONS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
        <SelectField label="Soil type" icon={Mountain} error={errors.soilType?.message} {...register('soilType')}>
          <option value="">Select soil type</option>
          {SOIL_TYPE_OPTIONS.map((soil) => (
            <option key={soil} value={soil}>
              {soil}
            </option>
          ))}
        </SelectField>
        <SelectField label="Irrigation type" icon={Droplets} error={errors.irrigationType?.message} {...register('irrigationType')}>
          <option value="">Select irrigation type</option>
          {IRRIGATION_TYPE_OPTIONS.map((irrigation) => (
            <option key={irrigation} value={irrigation}>
              {irrigation}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Farming experience (years)"
          type="number"
          min="0"
          max="100"
          icon={TrendingUp}
          error={errors.farmingExperience?.message}
          {...register('farmingExperience')}
        />
        <div className="flex items-end">
          <p className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
            <Sprout className="mr-1 inline h-4 w-4 text-primary-500" />
            Your experience helps us tailor crop recommendations.
          </p>
        </div>
        <TextField label="Primary crop" icon={Sprout} error={errors.primaryCrop?.message} {...register('primaryCrop')} />
        <TextField label="Secondary crop" icon={Sprout} error={errors.secondaryCrop?.message} {...register('secondaryCrop')} />

        <div className="sm:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Farm latitude"
              type="number"
              step="0.000001"
              icon={MapPin}
              error={errors.farmLatitude?.message}
              {...register('farmLatitude')}
            />
            <TextField
              label="Farm longitude"
              type="number"
              step="0.000001"
              icon={MapPin}
              error={errors.farmLongitude?.message}
              {...register('farmLongitude')}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 pt-5 dark:border-slate-800">
        <Button type="submit" loading={isLoading} size="lg" icon={Sprout}>
          {isLoading ? 'Saving...' : 'Save Farm Details'}
        </Button>
      </div>
    </form>
  );
}

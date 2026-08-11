import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { User, Phone, MapPin, Cake, Globe, Hash } from 'lucide-react';
import TextField from '../../components/common/TextField.jsx';
import SelectField from '../../components/common/SelectField.jsx';
import Button from '../../components/common/Button.jsx';
import { useProfile } from '../../hooks/useProfile.js';
import { GENDER_OPTIONS, LANGUAGE_OPTIONS } from '../../constants/profile.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const profileSchema = z.object({
  fullName: z
    .string()
    .min(3, 'Full name must be at least 3 characters')
    .max(80, 'Full name cannot exceed 80 characters'),
  phone: z.string().regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid phone number'),
  gender: z.string(),
  dob: z.string(),
  address: z.string().max(200, 'Address cannot exceed 200 characters'),
  state: z.string().max(80, 'State cannot exceed 80 characters'),
  district: z.string().max(80, 'District cannot exceed 80 characters'),
  village: z.string().max(80, 'Village cannot exceed 80 characters'),
  pincode: z
    .string()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit pincode')
    .or(z.literal('')),
  language: z.string(),
});

function toDateInputValue(date) {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function EditProfile() {
  useDocumentTitle('Edit Profile');
  const { profile, update, updateStatus, error, clearError } = useProfile();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: profile?.fullName || '',
      phone: profile?.phone || '',
      gender: profile?.gender || '',
      dob: toDateInputValue(profile?.dob),
      address: profile?.address || '',
      state: profile?.state || '',
      district: profile?.district || '',
      village: profile?.village || '',
      pincode: profile?.pincode || '',
      language: profile?.language || 'English',
    },
  });

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const onSubmit = async (values) => {
    const payload = {
      ...values,
      dob: values.dob || null,
      pincode: values.pincode || '',
    };
    try {
      await update(payload).unwrap();
      toast.success('Profile updated successfully');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update profile');
    }
  };

  const isLoading = updateStatus === 'loading';

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card space-y-6 p-6 sm:p-8">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Personal Information
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Keep your contact and location details up to date.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Full name" icon={User} error={errors.fullName?.message} autoComplete="name" {...register('fullName')} />
        <TextField label="Phone number" type="tel" icon={Phone} error={errors.phone?.message} autoComplete="tel" {...register('phone')} />
        <SelectField label="Gender" error={errors.gender?.message} {...register('gender')}>
          {GENDER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        <TextField label="Date of birth" type="date" icon={Cake} error={errors.dob?.message} {...register('dob')} />
        <div className="sm:col-span-2">
          <TextField label="Address" icon={MapPin} error={errors.address?.message} {...register('address')} />
        </div>
        <TextField label="Village" icon={MapPin} error={errors.village?.message} {...register('village')} />
        <TextField label="District" icon={MapPin} error={errors.district?.message} {...register('district')} />
        <TextField label="State" icon={MapPin} error={errors.state?.message} {...register('state')} />
        <TextField label="Pincode" icon={Hash} error={errors.pincode?.message} {...register('pincode')} />
        <SelectField label="Language" icon={Globe} error={errors.language?.message} {...register('language')}>
          {LANGUAGE_OPTIONS.map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="flex justify-end border-t border-slate-100 pt-5 dark:border-slate-800">
        <Button type="submit" loading={isLoading} size="lg">
          {isLoading ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}

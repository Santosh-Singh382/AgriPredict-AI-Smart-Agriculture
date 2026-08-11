import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Store, FileText, Briefcase } from 'lucide-react';
import TextField from '../../components/common/TextField.jsx';
import SelectField from '../../components/common/SelectField.jsx';
import Button from '../../components/common/Button.jsx';
import { useProfile } from '../../hooks/useProfile.js';
import { BUSINESS_TYPE_OPTIONS } from '../../constants/profile.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const buyerSchema = z.object({
  companyName: z.string().max(120, 'Company name cannot exceed 120 characters'),
  gstNumber: z
    .string()
    .regex(/^[0-9A-Za-z]{15}$/, 'Enter a valid 15-character GST number')
    .or(z.literal('')),
  businessType: z.string(),
});

export default function BuyerProfile() {
  useDocumentTitle('Business Details');
  const { profile, update, updateStatus, error, clearError } = useProfile();
  const bp = profile?.buyerProfile || {};

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(buyerSchema),
    defaultValues: {
      companyName: bp.companyName || '',
      gstNumber: bp.gstNumber || '',
      businessType: bp.businessType || '',
    },
  });

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const onSubmit = async (values) => {
    const buyerProfile = {
      companyName: values.companyName,
      gstNumber: values.gstNumber.toUpperCase(),
      businessType: values.businessType,
    };
    try {
      await update({ buyerProfile }).unwrap();
      toast.success('Business details updated successfully');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update business details');
    }
  };

  const isLoading = updateStatus === 'loading';

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card space-y-6 p-6 sm:p-8">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Business Details
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Add your company and GST information for verified transactions.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Company name" icon={Store} error={errors.companyName?.message} {...register('companyName')} />
        <TextField label="GST number" icon={FileText} error={errors.gstNumber?.message} placeholder="22AAAAA0000A1Z5" {...register('gstNumber')} />
        <div className="sm:col-span-2">
          <SelectField label="Business type" icon={Briefcase} error={errors.businessType?.message} {...register('businessType')}>
            <option value="">Select business type</option>
            {BUSINESS_TYPE_OPTIONS.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </SelectField>
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 pt-5 dark:border-slate-800">
        <Button type="submit" loading={isLoading} size="lg" icon={Store}>
          {isLoading ? 'Saving...' : 'Save Business Details'}
        </Button>
      </div>
    </form>
  );
}

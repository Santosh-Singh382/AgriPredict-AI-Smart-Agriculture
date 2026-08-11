import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save } from 'lucide-react';
import TextField from '../common/TextField.jsx';
import SelectField from '../common/SelectField.jsx';
import Button from '../common/Button.jsx';
import { UNITS } from '../../constants/agri.js';

const priceSchema = z
  .object({
    crop: z.string().min(1, 'Please select a crop'),
    market: z.string().min(1, 'Please select a market'),
    date: z.string().min(1, 'Date is required'),
    minPrice: z.coerce.number().min(0, 'Cannot be negative'),
    maxPrice: z.coerce.number().min(0, 'Cannot be negative'),
    modalPrice: z.coerce.number().min(0, 'Cannot be negative'),
    unit: z.string(),
    source: z.string().max(120, 'Source cannot exceed 120 characters'),
    remarks: z.string().max(500, 'Remarks cannot exceed 500 characters'),
  })
  .refine((data) => data.maxPrice >= data.minPrice, {
    message: 'Maximum price cannot be lower than minimum price',
    path: ['maxPrice'],
  })
  .refine((data) => data.modalPrice >= data.minPrice && data.modalPrice <= data.maxPrice, {
    message: 'Modal price must be between minimum and maximum price',
    path: ['modalPrice'],
  });

function toDateInputValue(date) {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function PriceFormModal({ open, price, crops, markets, loading, onClose, onSubmit }) {
  const isEdit = Boolean(price);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(priceSchema),
    defaultValues: {
      crop: '',
      market: '',
      date: toDateInputValue(new Date()),
      minPrice: undefined,
      maxPrice: undefined,
      modalPrice: undefined,
      unit: 'Quintal',
      source: '',
      remarks: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (price) {
      reset({
        crop: typeof price.crop === 'object' ? price.crop.id : price.crop,
        market: typeof price.market === 'object' ? price.market.id : price.market,
        date: toDateInputValue(price.date),
        minPrice: price.minPrice,
        maxPrice: price.maxPrice,
        modalPrice: price.modalPrice,
        unit: price.unit || 'Quintal',
        source: price.source || '',
        remarks: price.remarks || '',
      });
    } else {
      reset({
        crop: '',
        market: '',
        date: toDateInputValue(new Date()),
        minPrice: undefined,
        maxPrice: undefined,
        modalPrice: undefined,
        unit: 'Quintal',
        source: '',
        remarks: '',
      });
    }
  }, [open, price, reset]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-card-lg dark:bg-slate-900"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {isEdit ? 'Edit Price Entry' : 'Add Price Entry'}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {isEdit
                    ? 'Update the daily price for this crop and market.'
                    : 'Record today’s market price for a crop.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField label="Crop" error={errors.crop?.message} {...register('crop')}>
                  <option value="">Select a crop</option>
                  {crops.map((crop) => (
                    <option key={crop.id} value={crop.id}>
                      {crop.name}
                    </option>
                  ))}
                </SelectField>
                <SelectField label="Market" error={errors.market?.message} {...register('market')}>
                  <option value="">Select a market</option>
                  {markets.map((market) => (
                    <option key={market.id} value={market.id}>
                      {market.name}
                      {market.district ? ` (${market.district})` : ''}
                    </option>
                  ))}
                </SelectField>
                <TextField label="Date" type="date" error={errors.date?.message} {...register('date')} />
                <SelectField label="Unit" error={errors.unit?.message} {...register('unit')}>
                  {UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </SelectField>
                <TextField
                  label="Minimum price (₹)"
                  type="number"
                  step="any"
                  error={errors.minPrice?.message}
                  {...register('minPrice')}
                />
                <TextField
                  label="Maximum price (₹)"
                  type="number"
                  step="any"
                  error={errors.maxPrice?.message}
                  {...register('maxPrice')}
                />
                <TextField
                  label="Modal price (₹)"
                  type="number"
                  step="any"
                  error={errors.modalPrice?.message}
                  {...register('modalPrice')}
                />
                <TextField
                  label="Source"
                  error={errors.source?.message}
                  autoComplete="off"
                  {...register('source')}
                />
                <div className="sm:col-span-2">
                  <TextField
                    label="Remarks"
                    error={errors.remarks?.message}
                    autoComplete="off"
                    {...register('remarks')}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
                <Button variant="outline" onClick={onClose} disabled={loading}>
                  Cancel
                </Button>
                <Button type="submit" icon={Save} loading={loading}>
                  {isEdit ? 'Update Price' : 'Save Price'}
                </Button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, Store } from 'lucide-react';
import {
  fetchMarketById,
  createMarket,
  updateMarket,
  clearMarketsError,
  clearMarketsMessage,
  selectMarkets,
} from '../../redux/slices/marketSlice.js';
import { INDIAN_STATES, WORKING_DAYS_OPTIONS } from '../../constants/agri.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import TextField from '../../components/common/TextField.jsx';
import SelectField from '../../components/common/SelectField.jsx';
import Button from '../../components/common/Button.jsx';
import FormCard from '../../components/admin/FormCard.jsx';
import FullScreenLoader from '../../components/common/FullScreenLoader.jsx';

const marketSchema = z.object({
  name: z
    .string()
    .min(2, 'Market name must be at least 2 characters')
    .max(120, 'Market name cannot exceed 120 characters'),
  state: z.string().min(1, 'Please select a state'),
  district: z.string().min(1, 'District is required').max(60, 'District cannot exceed 60 characters'),
  city: z.string().max(60, 'City cannot exceed 60 characters'),
  address: z.string().max(300, 'Address cannot exceed 300 characters'),
  latitude: z.coerce.number().min(-90, 'Must be between -90 and 90').max(90, 'Must be between -90 and 90').optional(),
  longitude: z.coerce
    .number()
    .min(-180, 'Must be between -180 and 180')
    .max(180, 'Must be between -180 and 180')
    .optional(),
  contactNumber: z
    .string()
    .regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid contact number')
    .or(z.literal('')),
  workingDays: z.string(),
  openingTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour) format'),
  closingTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour) format'),
  status: z.enum(['active', 'inactive']),
});

export default function MarketForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? 'Edit Market' : 'Add Market');

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { current, status, actionStatus, actionError, lastMessage } = useSelector(selectMarkets);

  const prevActionStatus = useRef(actionStatus);

  const defaultValues = {
    name: '',
    state: '',
    district: '',
    city: '',
    address: '',
    latitude: undefined,
    longitude: undefined,
    contactNumber: '',
    workingDays: 'Monday - Saturday',
    openingTime: '06:00',
    closingTime: '18:00',
    status: 'active',
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(marketSchema),
    defaultValues,
  });

  useEffect(() => {
    if (isEdit) {
      dispatch(fetchMarketById(id));
    }
  }, [dispatch, id, isEdit]);

  useEffect(() => {
    if (actionError) {
      toast.error(actionError);
      dispatch(clearMarketsError());
    }
  }, [actionError, dispatch]);

  useEffect(() => {
    if (prevActionStatus.current === 'loading' && actionStatus === 'succeeded') {
      if (lastMessage) toast.success(lastMessage);
      dispatch(clearMarketsMessage());
    }
    prevActionStatus.current = actionStatus;
  }, [actionStatus, lastMessage, dispatch]);

  useEffect(() => {
    if (isEdit && current && current.id === id) {
      reset({
        name: current.name || '',
        state: current.state || '',
        district: current.district || '',
        city: current.city || '',
        address: current.address || '',
        latitude: current.latitude ?? undefined,
        longitude: current.longitude ?? undefined,
        contactNumber: current.contactNumber || '',
        workingDays: current.workingDays || 'Monday - Saturday',
        openingTime: current.openingTime || '06:00',
        closingTime: current.closingTime || '18:00',
        status: current.status || 'active',
      });
    }
  }, [current, id, isEdit, reset]);

  const onSubmit = async (values) => {
    const payload = {
      ...values,
      latitude: values.latitude ?? null,
      longitude: values.longitude ?? null,
    };

    try {
      if (isEdit) {
        await dispatch(updateMarket({ id, data: payload })).unwrap();
        toast.success('Market updated successfully.');
      } else {
        const result = await dispatch(createMarket(payload)).unwrap();
        toast.success(result.message || 'Market created successfully.');
      }
      navigate('/admin/markets');
    } catch (error) {
      toast.error(error?.message || 'Failed to save market.');
    }
  };

  if (isEdit && status === 'loading' && !current) {
    return <FullScreenLoader />;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/markets"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
        >
          <ArrowLeft size={16} />
          Back to markets
        </Link>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {isEdit ? 'Edit Market' : 'Add Market'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {isEdit
            ? 'Update the details of this market.'
            : 'Create a new mandi or market yard for price collection.'}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        <FormCard title="Market Information" description="Name and location of the market.">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <TextField
                label="Market name"
                icon={Store}
                error={errors.name?.message}
                autoComplete="off"
                {...register('name')}
              />
            </div>
            <SelectField label="State" error={errors.state?.message} {...register('state')}>
              <option value="">Select a state</option>
              {INDIAN_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </SelectField>
            <TextField
              label="District"
              error={errors.district?.message}
              autoComplete="off"
              {...register('district')}
            />
            <TextField
              label="City"
              error={errors.city?.message}
              autoComplete="off"
              {...register('city')}
            />
            <TextField
              label="Address"
              error={errors.address?.message}
              autoComplete="off"
              {...register('address')}
            />
          </div>
        </FormCard>

        <FormCard title="Coordinates" description="Optional GPS coordinates for mapping.">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Latitude"
              type="number"
              step="any"
              error={errors.latitude?.message}
              {...register('latitude')}
            />
            <TextField
              label="Longitude"
              type="number"
              step="any"
              error={errors.longitude?.message}
              {...register('longitude')}
            />
          </div>
        </FormCard>

        <FormCard title="Contact & Timings" description="How to reach the market and its working hours.">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Contact number"
              type="tel"
              error={errors.contactNumber?.message}
              autoComplete="off"
              {...register('contactNumber')}
            />
            <SelectField
              label="Working days"
              error={errors.workingDays?.message}
              {...register('workingDays')}
            >
              {WORKING_DAYS_OPTIONS.map((days) => (
                <option key={days} value={days}>
                  {days}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Opening time"
              type="time"
              error={errors.openingTime?.message}
              {...register('openingTime')}
            />
            <TextField
              label="Closing time"
              type="time"
              error={errors.closingTime?.message}
              {...register('closingTime')}
            />
          </div>
        </FormCard>

        <FormCard title="Availability" description="Control whether this market is active.">
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField label="Status" error={errors.status?.message} {...register('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectField>
          </div>
        </FormCard>

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <Button
            variant="outline"
            onClick={() => navigate('/admin/markets')}
            disabled={actionStatus === 'loading'}
          >
            Cancel
          </Button>
          <Button type="submit" icon={Save} loading={actionStatus === 'loading'} size="lg">
            {isEdit ? 'Update Market' : 'Create Market'}
          </Button>
        </div>
      </form>
    </div>
  );
}

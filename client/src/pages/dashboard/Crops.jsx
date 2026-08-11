import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Power, RotateCcw, Sprout } from 'lucide-react';
import {
  fetchCrops,
  updateCropStatus,
  deleteCrop,
  clearCropsError,
  clearCropsMessage,
  selectCrops,
} from '../../redux/slices/cropSlice.js';
import { CROP_CATEGORIES, SEASONS } from '../../constants/agri.js';
import { getAssetUrl, formatDate } from '../../utils/helpers.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/admin/PageHeader.jsx';
import SearchInput from '../../components/admin/SearchInput.jsx';
import ActiveBadge from '../../components/admin/ActiveBadge.jsx';
import ConfirmDialog from '../../components/admin/ConfirmDialog.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import TableSkeleton from '../../components/admin/TableSkeleton.jsx';
import EmptyState from '../../components/admin/EmptyState.jsx';
import Button from '../../components/common/Button.jsx';

const PAGE_SIZE = 10;

const CATEGORY_FILTERS = [
  { value: '', label: 'All categories' },
  ...CROP_CATEGORIES.map((category) => ({ value: category, label: category })),
];

const SEASON_FILTERS = [
  { value: '', label: 'All seasons' },
  ...SEASONS.map((season) => ({ value: season, label: season })),
];

const STATUS_FILTERS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export default function Crops() {
  useDocumentTitle('Manage Crops');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { crops, pagination, status, actionStatus, error, actionError, lastMessage } =
    useSelector(selectCrops);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pendingAction, setPendingAction] = useState(null);
  const prevActionStatus = useRef(actionStatus);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    dispatch(
      fetchCrops({
        search: debouncedSearch,
        category: categoryFilter,
        season: seasonFilter,
        status: statusFilter,
        page,
        limit: PAGE_SIZE,
      })
    );
  }, [dispatch, debouncedSearch, categoryFilter, seasonFilter, statusFilter, page]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearCropsError());
    }
  }, [error, dispatch]);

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
      setPendingAction(null);
    }
    prevActionStatus.current = actionStatus;
  }, [actionStatus, lastMessage, dispatch]);

  const isLoading = status === 'loading' && crops.length === 0;
  const actionInFlight = actionStatus === 'loading';

  const requestToggleStatus = (crop) => setPendingAction({ type: 'status', crop });
  const requestDelete = (crop) => setPendingAction({ type: 'delete', crop });

  const confirmAction = () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'status') {
      dispatch(
        updateCropStatus({
          id: pendingAction.crop.id,
          status: pendingAction.crop.status === 'active' ? 'inactive' : 'active',
        })
      );
    } else if (pendingAction.type === 'delete') {
      dispatch(deleteCrop(pendingAction.crop.id));
    }
  };

  const dialog = pendingAction
    ? pendingAction.type === 'delete'
      ? {
          title: 'Delete crop',
          description: `This will permanently remove ${pendingAction.crop.name}. This action cannot be undone.`,
          confirmLabel: 'Delete Crop',
          tone: 'danger',
        }
      : {
          title: pendingAction.crop.status === 'active' ? 'Deactivate crop' : 'Activate crop',
          description:
            pendingAction.crop.status === 'active'
              ? `${pendingAction.crop.name} will no longer appear in price forms and analytics.`
              : `${pendingAction.crop.name} will become available for price entries again.`,
          confirmLabel: pendingAction.crop.status === 'active' ? 'Deactivate' : 'Activate',
          tone: 'warning',
        }
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Crops"
        subtitle="Add, edit, and organise the crop catalogue used across the platform."
        actions={
          <Button onClick={() => navigate('/admin/crops/new')} icon={Plus}>
            Add Crop
          </Button>
        }
      />

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by name, scientific name or variety..."
          />
          <div className="flex flex-wrap gap-3">
            <select
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
              className="input-base h-10 w-auto py-2"
            >
              {CATEGORY_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
            <select
              value={seasonFilter}
              onChange={(event) => {
                setSeasonFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by season"
              className="input-base h-10 w-auto py-2"
            >
              {SEASON_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="input-base h-10 w-auto py-2"
            >
              {STATUS_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
                <th className="px-5 py-3.5 font-semibold">Crop</th>
                <th className="px-5 py-3.5 font-semibold">Category</th>
                <th className="px-5 py-3.5 font-semibold">Season</th>
                <th className="px-5 py-3.5 font-semibold">Harvest</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Updated</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableSkeleton rows={5} columns={7} />
              ) : crops.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Sprout}
                      title="No crops found"
                      description="No crops match your search or filters. Try adjusting them or add a new crop."
                    />
                  </td>
                </tr>
              ) : (
                crops.map((crop) => (
                  <tr
                    key={crop.id}
                    className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {crop.image ? (
                          <img
                            src={getAssetUrl(crop.image)}
                            alt={crop.name}
                            className="h-10 w-10 rounded-xl object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-secondary-600 text-white">
                            <Sprout size={18} />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">
                            {crop.name}
                          </p>
                          <p className="truncate text-xs italic text-slate-500 dark:text-slate-400">
                            {crop.scientificName || crop.variety || '-'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="badge bg-primary-50 text-primary-700 ring-1 ring-primary-600/20 dark:bg-primary-950 dark:text-primary-300">
                        {crop.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {crop.season}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {crop.expectedHarvestDuration > 0
                        ? `${crop.expectedHarvestDuration} days`
                        : '-'}
                    </td>
                    <td className="px-5 py-3.5">
                      <ActiveBadge active={crop.status === 'active'} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(crop.updatedAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/crops/${crop.id}/edit`)}
                          disabled={actionInFlight}
                          title="Edit crop"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestToggleStatus(crop)}
                          disabled={actionInFlight}
                          title={crop.status === 'active' ? 'Deactivate crop' : 'Activate crop'}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                            crop.status === 'active'
                              ? 'bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-400'
                          }`}
                        >
                          {crop.status === 'active' ? <Power size={15} /> : <RotateCcw size={15} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(crop)}
                          disabled={actionInFlight}
                          title="Delete crop"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600 transition-colors hover:bg-red-100 dark:bg-red-950 dark:text-red-400"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          pages={pagination?.pages}
          total={pagination?.total}
          limit={PAGE_SIZE}
          onChange={setPage}
          disabled={actionInFlight}
          label="crops"
        />
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={dialog?.title}
        description={dialog?.description}
        confirmLabel={dialog?.confirmLabel}
        tone={dialog?.tone}
        loading={actionInFlight}
        onConfirm={confirmAction}
        onCancel={() => !actionInFlight && setPendingAction(null)}
      />
    </div>
  );
}

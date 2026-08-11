import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Power, RotateCcw, MapPin, Store } from 'lucide-react';
import {
  fetchMarkets,
  updateMarketStatus,
  deleteMarket,
  clearMarketsError,
  clearMarketsMessage,
  selectMarkets,
} from '../../redux/slices/marketSlice.js';
import { INDIAN_STATES } from '../../constants/agri.js';
import { formatDate } from '../../utils/helpers.js';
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

const STATE_FILTERS = [
  { value: '', label: 'All states' },
  ...INDIAN_STATES.map((state) => ({ value: state, label: state })),
];

const STATUS_FILTERS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export default function Markets() {
  useDocumentTitle('Manage Markets');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { markets, pagination, status, actionStatus, error, actionError, lastMessage } =
    useSelector(selectMarkets);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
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
      fetchMarkets({
        search: debouncedSearch,
        state: stateFilter,
        status: statusFilter,
        page,
        limit: PAGE_SIZE,
      })
    );
  }, [dispatch, debouncedSearch, stateFilter, statusFilter, page]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearMarketsError());
    }
  }, [error, dispatch]);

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
      setPendingAction(null);
    }
    prevActionStatus.current = actionStatus;
  }, [actionStatus, lastMessage, dispatch]);

  const isLoading = status === 'loading' && markets.length === 0;
  const actionInFlight = actionStatus === 'loading';

  const requestToggleStatus = (market) => setPendingAction({ type: 'status', market });
  const requestDelete = (market) => setPendingAction({ type: 'delete', market });

  const confirmAction = () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'status') {
      dispatch(
        updateMarketStatus({
          id: pendingAction.market.id,
          status: pendingAction.market.status === 'active' ? 'inactive' : 'active',
        })
      );
    } else if (pendingAction.type === 'delete') {
      dispatch(deleteMarket(pendingAction.market.id));
    }
  };

  const dialog = pendingAction
    ? pendingAction.type === 'delete'
      ? {
          title: 'Delete market',
          description: `This will permanently remove ${pendingAction.market.name}. This action cannot be undone.`,
          confirmLabel: 'Delete Market',
          tone: 'danger',
        }
      : {
          title: pendingAction.market.status === 'active' ? 'Deactivate market' : 'Activate market',
          description:
            pendingAction.market.status === 'active'
              ? `${pendingAction.market.name} will no longer appear in price forms and analytics.`
              : `${pendingAction.market.name} will become available for price entries again.`,
          confirmLabel: pendingAction.market.status === 'active' ? 'Deactivate' : 'Activate',
          tone: 'warning',
        }
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Markets"
        subtitle="Add, edit, and organise mandis/market yards used for price collection."
        actions={
          <Button onClick={() => navigate('/admin/markets/new')} icon={Plus}>
            Add Market
          </Button>
        }
      />

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by name, city, district or state..."
          />
          <div className="flex flex-wrap gap-3">
            <select
              value={stateFilter}
              onChange={(event) => {
                setStateFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by state"
              className="input-base h-10 w-auto py-2"
            >
              {STATE_FILTERS.map((filter) => (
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
                <th className="px-5 py-3.5 font-semibold">Market</th>
                <th className="px-5 py-3.5 font-semibold">Location</th>
                <th className="px-5 py-3.5 font-semibold">Contact</th>
                <th className="px-5 py-3.5 font-semibold">Timings</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Updated</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableSkeleton rows={5} columns={7} />
              ) : markets.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Store}
                      title="No markets found"
                      description="No markets match your search or filters. Try adjusting them or add a new market."
                    />
                  </td>
                </tr>
              ) : (
                markets.map((market) => (
                  <tr
                    key={market.id}
                    className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-secondary-500 to-primary-600 text-white">
                          <Store size={18} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">
                            {market.name}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {market.city || 'Mandi'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <MapPin size={13} className="shrink-0 text-primary-500" />
                        <span>
                          {[market.district, market.state].filter(Boolean).join(', ') || '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {market.contactNumber || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {market.openingTime} - {market.closingTime}
                    </td>
                    <td className="px-5 py-3.5">
                      <ActiveBadge active={market.status === 'active'} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(market.updatedAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/markets/${market.id}/edit`)}
                          disabled={actionInFlight}
                          title="Edit market"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestToggleStatus(market)}
                          disabled={actionInFlight}
                          title={market.status === 'active' ? 'Deactivate market' : 'Activate market'}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                            market.status === 'active'
                              ? 'bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-400'
                          }`}
                        >
                          {market.status === 'active' ? <Power size={15} /> : <RotateCcw size={15} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(market)}
                          disabled={actionInFlight}
                          title="Delete market"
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
          label="markets"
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

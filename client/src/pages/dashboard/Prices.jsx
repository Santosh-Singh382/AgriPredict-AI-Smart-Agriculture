import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Upload, Banknote, CalendarDays, RefreshCw } from 'lucide-react';
import {
  fetchPrices,
  createPrice,
  updatePrice,
  deletePrice,
  clearPricesError,
  clearPricesMessage,
  selectPrices,
} from '../../redux/slices/priceSlice.js';
import { fetchCropOptions, selectCrops } from '../../redux/slices/cropSlice.js';
import { fetchMarketOptions, selectMarkets } from '../../redux/slices/marketSlice.js';
import { formatDate } from '../../utils/helpers.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/admin/PageHeader.jsx';
import SearchInput from '../../components/admin/SearchInput.jsx';
import ConfirmDialog from '../../components/admin/ConfirmDialog.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import TableSkeleton from '../../components/admin/TableSkeleton.jsx';
import EmptyState from '../../components/admin/EmptyState.jsx';
import PriceFormModal from '../../components/admin/PriceFormModal.jsx';
import Button from '../../components/common/Button.jsx';

const PAGE_SIZE = 10;

function priceRange(price) {
  if (price.minPrice === price.maxPrice) return `₹${price.minPrice}`;
  return `₹${price.minPrice} - ₹${price.maxPrice}`;
}

export default function Prices() {
  useDocumentTitle('Daily Price Management');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { prices, pagination, status, actionStatus, error, actionError, lastMessage } =
    useSelector(selectPrices);
  const { options: cropOptions, status: cropOptionsStatus } = useSelector(selectCrops);
  const { options: marketOptions, status: marketOptionsStatus } = useSelector(selectMarkets);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPrice, setEditingPrice] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const prevActionStatus = useRef(actionStatus);

  useEffect(() => {
    dispatch(fetchCropOptions());
    dispatch(fetchMarketOptions());
  }, [dispatch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    dispatch(
      fetchPrices({
        search: debouncedSearch,
        crop: cropFilter,
        market: marketFilter,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        limit: PAGE_SIZE,
      })
    );
  }, [dispatch, debouncedSearch, cropFilter, marketFilter, fromDate, toDate, page]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearPricesError());
    }
  }, [error, dispatch]);

  useEffect(() => {
    if (actionError) {
      toast.error(actionError);
      dispatch(clearPricesError());
    }
  }, [actionError, dispatch]);

  useEffect(() => {
    if (prevActionStatus.current === 'loading' && actionStatus === 'succeeded') {
      if (lastMessage) toast.success(lastMessage);
      dispatch(clearPricesMessage());
      setPendingDelete(null);
      setModalOpen(false);
      setEditingPrice(null);
      dispatch(fetchPrices({ page, limit: PAGE_SIZE }));
    }
    prevActionStatus.current = actionStatus;
  }, [actionStatus, lastMessage, dispatch, page]);

  const isLoading = status === 'loading' && prices.length === 0;
  const actionInFlight = actionStatus === 'loading';
  const optionsLoading = cropOptionsStatus === 'loading' || marketOptionsStatus === 'loading';

  const openAddModal = () => {
    setEditingPrice(null);
    setModalOpen(true);
  };

  const openEditModal = (price) => {
    setEditingPrice(price);
    setModalOpen(true);
  };

  const handleModalSubmit = async (values) => {
    try {
      if (editingPrice) {
        await dispatch(updatePrice({ id: editingPrice.id, data: values })).unwrap();
        toast.success('Price entry updated successfully.');
      } else {
        await dispatch(createPrice(values)).unwrap();
        toast.success('Price entry added successfully.');
      }
      setModalOpen(false);
      setEditingPrice(null);
    } catch (error) {
      toast.error(error?.message || 'Failed to save price entry.');
    }
  };

  const confirmDelete = () => {
    if (pendingDelete) {
      dispatch(deletePrice(pendingDelete.id));
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCropFilter('');
    setMarketFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || cropFilter || marketFilter || fromDate || toDate);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Price Management"
        subtitle="Record and maintain daily crop prices across markets."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={() => navigate('/admin/prices/sync')}>
              Sync from API
            </Button>
            <Button variant="outline" icon={Upload} onClick={() => navigate('/admin/prices/import')}>
              CSV Import
            </Button>
            <Button icon={Plus} onClick={openAddModal}>
              Add Price
            </Button>
          </>
        }
      />

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search by crop, market, district or state..."
            />
            <div className="flex flex-wrap gap-3">
              <select
                value={cropFilter}
                onChange={(event) => {
                  setCropFilter(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by crop"
                className="input-base h-10 w-auto py-2"
              >
                <option value="">All crops</option>
                {cropOptions.map((crop) => (
                  <option key={crop.id} value={crop.id}>
                    {crop.name}
                  </option>
                ))}
              </select>
              <select
                value={marketFilter}
                onChange={(event) => {
                  setMarketFilter(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by market"
                className="input-base h-10 w-auto py-2"
              >
                <option value="">All markets</option>
                {marketOptions.map((market) => (
                  <option key={market.id} value={market.id}>
                    {market.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
              <CalendarDays size={14} />
              Date range:
            </span>
            <input
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value);
                setPage(1);
              }}
              aria-label="From date"
              className="input-base h-10 w-auto py-2"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value);
                setPage(1);
              }}
              aria-label="To date"
              className="input-base h-10 w-auto py-2"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
                <th className="px-5 py-3.5 font-semibold">Crop</th>
                <th className="px-5 py-3.5 font-semibold">Market</th>
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 font-semibold">Price Range</th>
                <th className="px-5 py-3.5 font-semibold">Modal</th>
                <th className="px-5 py-3.5 font-semibold">Unit</th>
                <th className="px-5 py-3.5 font-semibold">Source</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableSkeleton rows={5} columns={8} />
              ) : prices.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={Banknote}
                      title="No price entries found"
                      description="No price records match your filters. Adjust them or add a new price entry."
                    />
                  </td>
                </tr>
              ) : (
                prices.map((price) => (
                  <tr
                    key={price.id}
                    className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {typeof price.crop === 'object' ? price.crop.name : '-'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-700 dark:text-slate-200">
                        {typeof price.market === 'object' ? price.market.name : '-'}
                      </p>
                      {typeof price.market === 'object' && price.market.district && (
                        <p className="text-xs text-slate-400 dark:text-slate-500">
                          {price.market.district}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(price.date)}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-200">
                      {priceRange(price)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-primary-600 dark:text-primary-400">
                      ₹{price.modalPrice}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {price.unit}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {price.source || '-'}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(price)}
                          disabled={actionInFlight}
                          title="Edit price"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(price)}
                          disabled={actionInFlight}
                          title="Delete price"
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
          label="price entries"
        />
      </div>

      <PriceFormModal
        open={modalOpen}
        price={editingPrice}
        crops={cropOptions}
        markets={marketOptions}
        loading={actionInFlight || optionsLoading}
        onClose={() => !actionInFlight && (setModalOpen(false), setEditingPrice(null))}
        onSubmit={handleModalSubmit}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete price entry"
        description={
          pendingDelete
            ? `This will permanently remove the price entry for ${
                typeof pendingDelete.crop === 'object' ? pendingDelete.crop.name : 'this crop'
              } on ${formatDate(pendingDelete.date)}.`
            : ''
        }
        confirmLabel="Delete Entry"
        tone="danger"
        loading={actionInFlight}
        onConfirm={confirmDelete}
        onCancel={() => !actionInFlight && setPendingDelete(null)}
      />
    </div>
  );
}

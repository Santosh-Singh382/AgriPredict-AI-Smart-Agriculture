import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, CloudSun, BellRing, FileText, Loader2, Inbox } from 'lucide-react';
import { dashboardService } from '../../services/dashboardService.js';
import { getErrorMessage } from '../../utils/helpers.js';

const TYPE_ICONS = {
  prediction: { icon: TrendingUp, color: 'text-primary-600 bg-primary-50 dark:bg-primary-950 dark:text-primary-400' },
  weather: { icon: CloudSun, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950 dark:text-sky-400' },
  alert: { icon: BellRing, color: 'text-red-600 bg-red-50 dark:bg-red-950 dark:text-red-400' },
  report: { icon: FileText, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400' },
};

export default function RecentActivity() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    dashboardService
      .getDashboard()
      .then((response) => {
        if (!mounted) return;
        setItems(response?.data?.recentActivity || []);
      })
      .catch(() => {
        if (!mounted) return;
        setItems([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="card p-6">
      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
        Recent Activity
      </h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Your latest predictions and weather alerts, straight from your activity.
      </p>

      <div className="mt-5 space-y-1">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
            <Loader2 size={16} className="animate-spin" />
            Loading your recent activity...
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <Inbox size={22} className="text-slate-300 dark:text-slate-600" />
            <p className="text-sm text-slate-500 dark:text-slate-400">No activity yet.</p>
            <Link to="/predictions" className="text-xs font-medium text-primary-600 hover:underline dark:text-primary-400">
              Make your first prediction
            </Link>
          </div>
        ) : (
          items.map((item) => {
            const { icon: Icon, color } = TYPE_ICONS[item.type] || TYPE_ICONS.report;
            const inner = (
              <div className="flex items-start gap-3.5 rounded-xl px-3 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${color}`}>
                  <Icon size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{item.meta || ''}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">{item.time}</span>
              </div>
            );
            return item.link ? (
              <Link key={item.id} to={item.link} className="block">
                {inner}
              </Link>
            ) : (
              <div key={item.id}>{inner}</div>
            );
          })
        )}
      </div>
    </div>
  );
}

import WelcomeCard from '../../components/dashboard/WelcomeCard.jsx';
import UserInfoCard from '../../components/dashboard/UserInfoCard.jsx';
import QuickActions from '../../components/dashboard/QuickActions.jsx';
import RecentActivity from '../../components/dashboard/RecentActivity.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function Dashboard() {
  useDocumentTitle('Dashboard');

  return (
    <div className="space-y-6">
      <WelcomeCard />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <QuickActions />
          <RecentActivity />
        </div>
        <UserInfoCard />
      </div>
    </div>
  );
}

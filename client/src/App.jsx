import { useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { initializeAuth, logoutUser } from './redux/slices/authSlice.js';
import { authEvents } from './utils/authEvents.js';

import PublicLayout from './layouts/PublicLayout.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import AuthLayout from './components/auth/AuthLayout.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import GuestRoute from './routes/GuestRoute.jsx';
import ScrollToTop from './components/ui/ScrollToTop.jsx';

import Home from './pages/Home.jsx';
import About from './pages/About.jsx';
import Features from './pages/Features.jsx';
import Contact from './pages/Contact.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import Unauthorized from './pages/Unauthorized.jsx';
import NotFound from './pages/NotFound.jsx';
import Dashboard from './pages/dashboard/Dashboard.jsx';
import ProfileLayout from './pages/dashboard/ProfileLayout.jsx';
import ProfileOverview from './pages/dashboard/ProfileOverview.jsx';
import EditProfile from './pages/dashboard/EditProfile.jsx';
import FarmerProfile from './pages/dashboard/FarmerProfile.jsx';
import BuyerProfile from './pages/dashboard/BuyerProfile.jsx';
import ChangePassword from './pages/dashboard/ChangePassword.jsx';
import AdminUsers from './pages/dashboard/AdminUsers.jsx';
import Crops from './pages/dashboard/Crops.jsx';
import CropForm from './pages/dashboard/CropForm.jsx';
import Markets from './pages/dashboard/Markets.jsx';
import MarketForm from './pages/dashboard/MarketForm.jsx';
import Prices from './pages/dashboard/Prices.jsx';
import CsvImport from './pages/dashboard/CsvImport.jsx';
import AnalyticsDashboard from './pages/dashboard/AnalyticsDashboard.jsx';
import PriceHistory from './pages/dashboard/PriceHistory.jsx';
import PriceSync from './pages/dashboard/PriceSync.jsx';
import Predictions from './pages/dashboard/Predictions.jsx';
import WeatherDashboard from './pages/dashboard/WeatherDashboard.jsx';
import MlModelDashboard from './pages/dashboard/MlModelDashboard.jsx';

function App() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    dispatch(initializeAuth());
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = authEvents.subscribe((event) => {
      if (event.type === 'SESSION_EXPIRED') {
        dispatch(logoutUser());
        toast.error('Your session has expired. Please log in again.');
        navigate('/login', { replace: true });
      }
    });
    return unsubscribe;
  }, [dispatch, navigate]);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      >
        <ScrollToTop />
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/features" element={<Features />} />
            <Route path="/contact" element={<Contact />} />
          </Route>

          <Route element={<GuestRoute />}>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
            </Route>
          </Route>

          <Route path="/verify-email" element={<VerifyEmail />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/weather" element={<WeatherDashboard />} />
              <Route path="/predictions" element={<Predictions />} />
              <Route path="/profile" element={<ProfileLayout />}>
                <Route index element={<ProfileOverview />} />
                <Route path="overview" element={<ProfileOverview />} />
                <Route path="edit" element={<EditProfile />} />
                <Route path="farmer" element={<FarmerProfile />} />
                <Route path="buyer" element={<BuyerProfile />} />
                <Route path="change-password" element={<ChangePassword />} />
              </Route>
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/analytics" element={<AnalyticsDashboard />} />
              <Route path="/admin/ml-model" element={<MlModelDashboard />} />
              <Route path="/admin/crops" element={<Crops />} />
              <Route path="/admin/crops/new" element={<CropForm />} />
              <Route path="/admin/crops/:id/edit" element={<CropForm />} />
              <Route path="/admin/markets" element={<Markets />} />
              <Route path="/admin/markets/new" element={<MarketForm />} />
              <Route path="/admin/markets/:id/edit" element={<MarketForm />} />
              <Route path="/admin/prices" element={<Prices />} />
              <Route path="/admin/prices/import" element={<CsvImport />} />
              <Route path="/admin/prices/sync" element={<PriceSync />} />
              <Route path="/admin/prices/history" element={<PriceHistory />} />
            </Route>
          </Route>

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default App;

import {
  TrendingUp,
  Sprout,
  BarChart3,
  CloudSun,
  ShieldCheck,
  Users,
} from 'lucide-react';

export const APP_NAME = 'AgriPredict AI';
export const TAGLINE =
  'AI-Powered Crop Market Price Prediction & Smart Agriculture Decision Support System';

export const APP_URL = 'https://agripredict.ai';

export const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Features', to: '/features' },
  { label: 'Contact', to: '/contact' },
];

export const FEATURES = [
  {
    icon: TrendingUp,
    title: 'Price Prediction',
    description:
      'AI models forecast crop prices 30-90 days ahead using historical mandi data, weather patterns and market demand.',
  },
  {
    icon: Sprout,
    title: 'Crop Recommendations',
    description:
      'Get personalised suggestions for the most profitable crops based on soil health, season and region.',
  },
  {
    icon: BarChart3,
    title: 'Market Intelligence',
    description:
      'Live mandi rates, price trends and demand-supply analytics delivered in a simple, farmer-friendly dashboard.',
  },
  {
    icon: CloudSun,
    title: 'Weather Insights',
    description:
      'Hyper-local forecasts and agronomic advisories to help you plan sowing, irrigation and harvesting.',
  },
  {
    icon: ShieldCheck,
    title: 'Quality & Fair Pricing',
    description:
      'Transparent price discovery ensures you always get fair value for your produce at the right time.',
  },
  {
    icon: Users,
    title: 'Community & Advisory',
    description:
      'Connect with agri-experts and fellow farmers. Share insights and make better collective decisions.',
  },
];

export const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create Your Account',
    description:
      'Register as a farmer or buyer in under two minutes and verify your identity.',
  },
  {
    step: '02',
    title: 'Share Farm & Location',
    description:
      'Tell us your state, district and village so our models can localise every insight.',
  },
  {
    step: '03',
    title: 'Get AI Predictions',
    description:
      'Receive accurate price forecasts, crop recommendations and market intelligence.',
  },
  {
    step: '04',
    title: 'Sell at the Right Time',
    description:
      'Decide when and where to sell with confidence, backed by data-driven forecasts.',
  },
];

export const BENEFITS = [
  {
    title: 'Higher Farmer Income',
    description:
      'Sell at the peak price window and reduce distress sales by up to 28%.',
  },
  {
    title: 'Reduced Risk',
    description:
      'Weather and market alerts help you hedge against unexpected losses.',
  },
  {
    title: 'Data Driven Decisions',
    description:
      'Every recommendation is backed by verified, historical market data.',
  },
  {
    title: 'Region-Specific Insights',
    description:
      'Village and district level intelligence tailored to your local mandi.',
  },
  {
    title: 'Save Time & Fuel',
    description:
      'Know the best mandi before you travel, avoiding wasted trips and spoilage.',
  },
  {
    title: 'Empowering Buyers Too',
    description:
      'Buyers source quality produce at transparent, AI-verified fair prices.',
  },
];

export const QUICK_ACTIONS = [
  { title: 'Predict Prices', description: 'AI forecast for your crop', icon: TrendingUp, to: '/predictions' },
  { title: 'Weather Insights', description: 'Live weather & alerts', icon: CloudSun, to: '/weather' },
  { title: 'My Profile', description: 'Manage your account', icon: Users, to: '/profile' },
];

export const ADMIN_QUICK_ACTIONS = [
  { title: 'Market Analytics', description: 'Live mandi analytics', icon: BarChart3, to: '/admin/analytics' },
  { title: 'Daily Prices', description: 'Manage price entries', icon: ShieldCheck, to: '/admin/prices' },
  { title: 'Manage Markets', description: 'Market catalogue', icon: Sprout, to: '/admin/markets' },
  { title: 'Manage Crops', description: 'Crop catalogue', icon: BarChart3, to: '/admin/crops' },
];

export const SOCIAL_LINKS = [
  { label: 'Twitter', href: '#' },
  { label: 'Facebook', href: '#' },
  { label: 'Instagram', href: '#' },
  { label: 'LinkedIn', href: '#' },
];

export const FOOTER_QUICK_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Features', to: '/features' },
  { label: 'Contact', to: '/contact' },
  { label: 'Login', to: '/login' },
  { label: 'Register', to: '/register' },
];

export const DASHBOARD_NAV = [
  { label: 'Dashboard', to: '/dashboard', icon: BarChart3 },
  { label: 'My Profile', to: '/profile', icon: Users },
];

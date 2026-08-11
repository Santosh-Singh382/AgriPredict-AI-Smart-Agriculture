export const CROP_CATEGORIES = [
  'Cereals',
  'Pulses',
  'Oilseeds',
  'Vegetables',
  'Fruits',
  'Spices',
  'Cash Crops',
  'Others',
];

export const SEASONS = ['Kharif', 'Rabi', 'Zaid', 'All Seasons', 'Year Round'];

export const UNITS = ['Quintal', 'Kilogram', 'Tonne', 'Bag', 'Dozen', '100 Count'];

export const RESOURCE_STATUSES = ['active', 'inactive'];

export const PRICE_RANGES = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '6m', label: 'Last 6 months' },
  { value: '1y', label: 'Last 1 year' },
  { value: 'custom', label: 'Custom range' },
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const WORKING_DAYS_OPTIONS = [
  'Monday - Saturday',
  'Monday - Friday',
  'All 7 days',
  'Monday - Sunday',
  'Sunday closed',
  'Saturday & Sunday closed',
  'Government holidays only',
];

export const IMPORT_TEMPLATE_COLUMNS = [
  'crop',
  'market',
  'date',
  'minPrice',
  'maxPrice',
  'modalPrice',
  'unit',
  'source',
  'remarks',
];

export const IMPORT_SAMPLE_ROW = {
  crop: 'Wheat',
  market: 'Pune Market Yard',
  date: '2026-08-07',
  minPrice: '2000',
  maxPrice: '2200',
  modalPrice: '2100',
  unit: 'Quintal',
  source: 'Manual',
  remarks: 'Daily market report',
};

export const CSV_IMPORT_LIMITS = {
  maxFileSizeMb: 50,
  maxRows: 100000,
  maxFileSizeBytes: 50 * 1024 * 1024,
  maxReportedErrors: 500,
};

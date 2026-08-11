import dotenv from 'dotenv';

dotenv.config();

const REQUIRED_IN_PRODUCTION = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

REQUIRED_IN_PRODUCTION.forEach((key) => {
  if (process.env.NODE_ENV === 'production' && !process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
});

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/agripredict',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    refreshCookieMaxAge: parseInt(process.env.REFRESH_COOKIE_MAX_AGE || '604800000', 10),
  },
  email: {
    host: process.env.EMAIL_HOST || '',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    user: process.env.EMAIL_USER || '',
    pass: process.env.EMAIL_PASS || '',
    from: process.env.EMAIL_FROM || 'AgriPredict AI <no-reply@agripredict.ai>',
  },
  csv: {
    maxFileSizeMb: parseInt(process.env.CSV_MAX_FILE_SIZE_MB || '50', 10),
    batchSize: parseInt(process.env.CSV_IMPORT_BATCH_SIZE || '500', 10),
    maxRows: parseInt(process.env.CSV_MAX_ROWS || '100000', 10),
    maxReportedErrors: parseInt(process.env.CSV_MAX_REPORTED_ERRORS || '500', 10),
    importRateLimit: parseInt(process.env.CSV_IMPORT_RATE_LIMIT || '10', 10),
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'agripredict/avatars',
  },
  admin: {
    name: process.env.ADMIN_NAME || 'System Admin',
    email: process.env.ADMIN_EMAIL || 'admin@agripredict.ai',
    password: process.env.ADMIN_PASSWORD || 'Admin@123456',
    phone: process.env.ADMIN_PHONE || '+919999999999',
  },
  mlService: {
    url: process.env.ML_SERVICE_URL || 'http://localhost:8000',
    timeout: parseInt(process.env.ML_SERVICE_TIMEOUT || '30', 10),
    apiKey: process.env.ML_SERVICE_API_KEY || '',
    minHistory: parseInt(process.env.ML_MIN_HISTORY || '30', 10),
  },
  weather: {
    provider: process.env.WEATHER_PROVIDER || 'open-meteo',
    apiKey: process.env.WEATHER_API_KEY || '',
    baseUrl: (process.env.WEATHER_API_BASE_URL || 'https://api.open-meteo.com/v1').replace(/\/+$/, ''),
    historyBaseUrl: (process.env.WEATHER_HISTORY_BASE_URL || 'https://archive-api.open-meteo.com/v1').replace(/\/+$/, ''),
    timeout: parseInt(process.env.WEATHER_TIMEOUT || '20', 10),
    currentCacheTtlSeconds: parseInt(process.env.WEATHER_CURRENT_CACHE_TTL_SECONDS || '600', 10),
    forecastCacheTtlSeconds: parseInt(process.env.WEATHER_FORECAST_CACHE_TTL_SECONDS || '1800', 10),
    historyCacheTtlSeconds: parseInt(process.env.WEATHER_HISTORY_CACHE_TTL_SECONDS || '86400', 10),
    maxForecastDays: parseInt(process.env.WEATHER_MAX_FORECAST_DAYS || '16', 10),
    defaultForecastDays: parseInt(process.env.WEATHER_DEFAULT_FORECAST_DAYS || '5', 10),
  },
  price: {
    provider: process.env.PRICE_PROVIDER || 'data-gov-in',
    apiKey: process.env.PRICE_API_KEY || '',
    baseUrl: (process.env.PRICE_API_BASE_URL || 'https://api.data.gov.in/resource').replace(/\/+$/, ''),
    resourceId: process.env.PRICE_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070',
    timeout: parseInt(process.env.PRICE_API_TIMEOUT || '30', 10),
    pageSize: parseInt(process.env.PRICE_API_PAGE_SIZE || '500', 10),
    maxRecords: parseInt(process.env.PRICE_MAX_RECORDS || '5000', 10),
    syncDays: parseInt(process.env.PRICE_SYNC_DAYS || '90', 10),
  },
  mandi: {
    provider: process.env.MANDI_PROVIDER || 'data-gov-in',
    apiKey: process.env.DATA_GOV_API_KEY || process.env.PRICE_API_KEY || '',
    baseUrl: (process.env.DATA_GOV_BASE_URL || process.env.PRICE_API_BASE_URL || 'https://api.data.gov.in/resource').replace(/\/+$/, ''),
    resourceId: process.env.DATA_GOV_RESOURCE_ID || process.env.PRICE_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070',
    timeout: parseInt(process.env.DATA_GOV_TIMEOUT || '30', 10),
    pageSize: parseInt(process.env.DATA_GOV_PAGE_SIZE || '500', 10),
    rateDelay: parseFloat(process.env.DATA_GOV_RATE_DELAY || '0.4', 10),
    maxRecords: parseInt(process.env.MANDI_MAX_RECORDS || '5000', 10),
    bootstrapDir: process.env.MANDI_BOOTSTRAP_DIR || '../ml-service/data/raw',
    unit: process.env.MANDI_UNIT || 'Quintal',
  },
};

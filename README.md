# 🌾 AgriPredict AI

## AI-Powered Crop Market Price Prediction & Smart Agriculture Decision Support System

AgriPredict AI is a full-stack smart agriculture platform designed to help farmers and buyers make **data-driven decisions** using real market prices, AI-powered crop price prediction, and real-time weather intelligence.

The platform combines:

* 🌾 Crop & market management
* 💰 Real mandi price data
* 🤖 AI-based price prediction
* 🌦️ Real-time and historical weather data
* 📊 Analytics and prediction dashboards
* 👨‍🌾 Farmer and buyer profiles
* 🔐 Secure authentication and role-based access
* 🧠 Weather-aware price analysis

The project currently covers **Phase 1 through Phase 5**, including the FastAPI machine-learning service and weather-aware price prediction.

---

## 📌 Table of Contents

* [Features](#-features)
* [System Architecture](#-system-architecture)
* [Tech Stack](#-tech-stack)
* [Project Structure](#-project-structure)
* [Prerequisites](#-prerequisites)
* [Environment Variables](#-environment-variables)
* [Installation](#-installation)
* [Running the Application](#-running-the-application)
* [AI & ML Pipeline](#-ai--ml-pipeline)
* [Weather Intelligence](#-weather-intelligence)
* [API Documentation](#-api-documentation)
* [Security](#-security)
* [Available Scripts](#-available-scripts)
* [Future Roadmap](#-future-roadmap)
* [License](#-license)

---

# 🚀 Features

## Phase 1 — Authentication & Platform Foundation

### Authentication

* Farmer registration
* Buyer registration
* Admin login
* Login / logout
* Forgot password
* Password reset using secure tokens
* Email verification
* JWT access tokens
* Rotating refresh tokens
* HTTP-only refresh-token cookies
* Remember Me
* Persistent authentication
* Protected routes
* Role-based access control

### Supported Roles

```text
Farmer
Buyer
Admin
```

---

# 👤 Phase 2 — User & Farmer Management

## User Profile

* Complete user profile
* Gender
* Date of birth
* Address
* State
* District
* Village
* Pincode
* Preferred language
* Profile overview
* Role-specific dashboard information
* Avatar upload
* Cloudinary support
* Local-storage fallback
* Change password
* Password validation

### Validation

* React Hook Form
* Zod validation
* Express Validator
* Email validation
* Phone validation
* Password confirmation

## Farmer Profile

* Land area
* Land unit
* Soil type
* Irrigation type
* Farming experience
* Primary crops
* Secondary crops
* Farm GPS coordinates

## Buyer Profile

* Company name
* GST number
* Business type

## Admin Dashboard

* Search users
* Paginated user table
* Filter by role
* Filter by status
* Total users
* Total farmers
* Total buyers
* New users
* Verified users
* Verify users
* Activate / deactivate users
* Change roles
* Delete users

---

# 🌾 Phase 3 — Crop, Market & Price Management

The platform manages crop, market and historical price information required for analytics and machine-learning prediction.

### Core Data

* Crops
* Markets
* Daily market prices
* Historical prices
* State
* District
* Market
* Commodity
* Variety
* Price information

### Real Market Data

AgriPredict AI is designed to use **real mandi price data** rather than synthetic/generated market prices.

Primary source:

**data.gov.in — Current Daily Price of Various Commodities from Various Markets (Mandi)**

API-based synchronization and CSV import are supported.

---

# 🤖 Phase 4 — AI Price Prediction Engine

The machine-learning service is implemented as a standalone **Python FastAPI service**.

## ML Pipeline

```text
MongoDB / Real Mandi Data
          ↓
     Data Export
          ↓
 Data Cleaning & Validation
          ↓
   Feature Engineering
          ↓
Chronological Data Split
          ↓
     Model Training
          ↓
 Model Evaluation
          ↓
   Best Model Selection
          ↓
     Model Versioning
          ↓
      FastAPI API
          ↓
    Node.js Gateway
          ↓
    React Frontend
```

## Data Processing

* MongoDB dataset export
* Data cleaning
* Data validation
* Data-quality reports
* Duplicate handling
* Calendar features
* Lag features
* Rolling features
* Price-difference features
* Leakage-safe feature engineering

## Dataset Split

```text
Training      → 70%
Validation    → 15%
Testing       → 15%
```

The split is chronological to avoid future-data leakage.

## Models

The training pipeline evaluates:

* Naive Baseline
* Linear Regression
* Random Forest
* XGBoost

The best model is selected based on validation RMSE.

## Model Management

* Model versioning
* Model metadata
* Training metrics
* EDA reports
* Model health information
* Admin retraining
* Prediction history
* Actual-price reconciliation

## ML API

```text
GET  /health
GET  /api/model/info

POST /api/predictions/predict
POST /api/predictions/forecast

POST /api/training/retrain
```

The retraining endpoint is protected using an ML service API key.

---

# 🌦️ Phase 5 — Weather Integration & Weather-Aware AI

AgriPredict AI integrates real weather data into agricultural decision support.

## Weather Providers

### Open-Meteo

* Free
* No API key required
* Current weather
* 16-day forecast
* Historical weather archive

### OpenWeatherMap

* Supported through provider abstraction
* Requires API key

The provider can be changed using:

```env
WEATHER_PROVIDER=open-meteo
```

without changing application logic.

---

# 📍 Location Intelligence

The weather system resolves:

```text
Market
   ↓
District
   ↓
State
   ↓
Coordinates
```

The system prefers stored market coordinates and falls back to curated district/state coordinates when required.

---

# 🌤️ Weather Features

## Weather Dashboard

The `/weather` dashboard provides:

* Location selector
* State selection
* District selection
* Market selection
* Current weather
* 16-day forecast
* Temperature charts
* Rainfall charts
* Humidity charts
* Weather alerts
* Crop weather impact
* Weather-aware price prediction

## Weather Cache

Weather information is cached in MongoDB to reduce unnecessary external API calls.

Supported cache types:

```text
current
forecast
historical
```

Cache TTLs are configurable through environment variables.

---

# 🚨 Weather Alert Engine

The alert engine evaluates real weather data for:

* Heavy rain
* High temperature
* Low temperature
* Strong wind
* High probability of rain
* Extreme weather

Severity levels:

```text
LOW
MEDIUM
HIGH
CRITICAL
```

Weather alerts are generated only from real weather data.

---

# 🌱 Crop Weather Impact

The system provides crop-specific weather impact analysis using:

* Temperature
* Rainfall
* Humidity
* Wind

The system intentionally uses conservative terminology such as:

* Potential impact
* Risk indicator

It does not claim certainty about weather-related crop outcomes.

---

# 🧠 Weather-Aware Price Prediction

The ML service compares two models:

```text
Model A
Price-only model

        VS

Model B
Price + Weather model
```

Weather features include leakage-safe historical values such as:

```text
weather_temp_lag1
weather_humidity_lag1
weather_wind_lag1
weather_rain_lag1
weather_rain_lag7_sum
weather_rain_lag30_sum
```

Weather features are calculated only from information available **before the prediction date**.

The system reports the actual improvement—or lack of improvement—between the two models.

Weather-aware models are stored separately so the original Phase 4 model is not overwritten.

---

# 🏗️ System Architecture

```text
┌───────────────────────────────┐
│        React Frontend         │
│          Port 5173            │
└───────────────┬───────────────┘
                │
                │ /api
                ▼
┌───────────────────────────────┐
│      Node.js + Express        │
│          Port 5000            │
│                               │
│ Auth / Users / Crops / Market │
│ Prices / Predictions / Weather│
└───────┬───────────────┬───────┘
        │               │
        │               │
        ▼               ▼
┌──────────────┐  ┌────────────────┐
│   MongoDB    │  │ FastAPI ML     │
│              │  │ Service        │
│ Users        │  │ Port 8000      │
│ Crops        │  │                │
│ Markets      │  │ Prediction     │
│ Prices       │  │ Training       │
│ Predictions  │  │ Weather Models │
│ Weather      │  └────────────────┘
└──────────────┘
        │
        ▼
┌───────────────────────────────┐
│ External Real Data Providers  │
│                               │
│ data.gov.in                   │
│ Open-Meteo                    │
│ OpenWeatherMap (optional)     │
└───────────────────────────────┘
```

### Important Architecture Rule

The React frontend does **not** directly call the FastAPI ML service.

Instead:

```text
React
  ↓
Express Backend
  ↓
FastAPI ML Service
```

This keeps ML endpoints behind the backend gateway.

---

# 🛠️ Tech Stack

| Layer            | Technologies                                |
| ---------------- | ------------------------------------------- |
| Frontend         | React 19, Vite, Tailwind CSS                |
| State Management | Redux Toolkit                               |
| Routing          | React Router DOM                            |
| HTTP             | Axios                                       |
| Forms            | React Hook Form, Zod                        |
| UI / Animation   | Framer Motion, React Icons, Lucide React    |
| Charts           | Recharts                                    |
| Notifications    | React Hot Toast                             |
| Backend          | Node.js, Express.js                         |
| Database         | MongoDB, Mongoose                           |
| Authentication   | JWT, bcryptjs, HTTP-only cookies            |
| Validation       | Express Validator                           |
| Security         | Helmet, CORS, Rate Limiting, Mongo Sanitize |
| Email            | Nodemailer                                  |
| File Upload      | Multer, Cloudinary                          |
| ML               | Python 3.11+, FastAPI, Uvicorn              |
| ML Libraries     | Pandas, NumPy, Scikit-learn, XGBoost        |
| ML Utilities     | Joblib, Pydantic, PyMongo                   |
| Visualization    | Matplotlib                                  |
| Testing          | pytest                                      |

---

# 📁 Project Structure

```text
AgriPredict-AI-Smart-Agriculture/
│
├── client/                         # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   ├── common/
│   │   │   ├── dashboard/
│   │   │   ├── home/
│   │   │   ├── layout/
│   │   │   └── ui/
│   │   ├── constants/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   │   └── dashboard/
│   │   ├── redux/
│   │   │   └── slices/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── vite.config.js
│   └── package.json
│
├── server/                         # Node.js + Express backend
│   ├── public/
│   │   └── uploads/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── seed/
│   │   ├── services/
│   │   │   └── weather/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
├── ml-service/                    # Python FastAPI ML service
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── logging_config.py
│   │   ├── api/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── weather/
│   │   ├── pipeline/
│   │   └── utils/
│   ├── training/
│   ├── models/
│   ├── metadata/
│   ├── datasets/
│   ├── reports/
│   ├── tests/
│   ├── .env.example
│   ├── requirements.txt
│   └── README.md
│
├── .gitignore
└── README.md
```

---

# 📋 Prerequisites

Install the following before running the project:

### Node.js

```text
Node.js >= 18
```

Tested with Node.js 22.

### npm

```text
npm >= 9
```

### Python

```text
Python 3.11+
```

### MongoDB

Local MongoDB:

```text
mongodb://127.0.0.1:27017
```

MongoDB Atlas can also be used.

---

# 🔐 Environment Variables

## Backend

Create:

```text
server/.env
```

from:

```text
server/.env.example
```

Example:

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=mongodb://127.0.0.1:27017/agri_predict_ai

CLIENT_URL=http://localhost:5173

JWT_ACCESS_SECRET=replace_with_a_long_random_access_secret
JWT_REFRESH_SECRET=replace_with_a_long_random_refresh_secret

JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

REFRESH_COOKIE_MAX_AGE=604800000

ML_SERVICE_URL=http://localhost:8000
ML_SERVICE_TIMEOUT=30
ML_SERVICE_API_KEY=change-me-strong-ml-api-key
ML_MIN_HISTORY=30

WEATHER_PROVIDER=open-meteo
WEATHER_API_KEY=
WEATHER_API_BASE_URL=https://api.open-meteo.com/v1
WEATHER_HISTORY_BASE_URL=https://archive-api.open-meteo.com/v1
WEATHER_TIMEOUT=20

WEATHER_CURRENT_CACHE_TTL_SECONDS=600
WEATHER_FORECAST_CACHE_TTL_SECONDS=1800
WEATHER_HISTORY_CACHE_TTL_SECONDS=86400

WEATHER_MAX_FORECAST_DAYS=16
WEATHER_DEFAULT_FORECAST_DAYS=5
```

For real mandi-price API synchronization, configure your `data.gov.in` API key according to the project's price-ingestion configuration.

---

# 🌐 Frontend Environment

Create:

```text
client/.env
```

from:

```text
client/.env.example
```

Example:

```env
VITE_API_URL=/api
```

During development, Vite proxies API requests to:

```text
http://localhost:5000
```

---

# 🤖 ML Service Environment

Create:

```text
ml-service/.env
```

from:

```text
ml-service/.env.example
```

Example:

```env
ML_SERVICE_NAME=ml-service
ML_HOST=0.0.0.0
ML_PORT=8000
ML_LOG_LEVEL=INFO

MONGODB_URI=mongodb://127.0.0.1:27017/agri_predict_ai
MONGODB_DB=agri_predict_ai

ML_MODEL_PATH=models/crop_price_model.joblib
ML_PREPROCESSOR_PATH=models/preprocessor.joblib
ML_METADATA_PATH=metadata/model_metadata.json

ML_MIN_HISTORY=30
ML_MODEL_VERSION=1.0.0

ML_SERVICE_API_KEY=change-me-strong-ml-api-key

ML_WEATHER_MIN_ROWS=200
ML_WEATHER_MODEL_VERSION=1.0.0
ML_WEATHER_DATASET_PATH=datasets/price_weather.csv
ML_WEATHER_MODELS_DIR=models/weather_comparison
```

### API Key Requirement

The following values must match:

```text
server/.env
        ↓
ML_SERVICE_API_KEY

ml-service/.env
        ↓
ML_SERVICE_API_KEY
```

---

# 📦 Installation

## 1. Clone Repository

```bash
git clone https://github.com/YOUR_USERNAME/AgriPredict-AI-Smart-Agriculture.git

cd AgriPredict-AI-Smart-Agriculture
```

## 2. Install Backend Dependencies

```bash
cd server
npm install
```

## 3. Install Frontend Dependencies

```bash
cd ../client
npm install
```

## 4. Create Python Virtual Environment

```bash
cd ../ml-service

python -m venv .venv
```

### Windows PowerShell

```powershell
.\.venv\Scripts\Activate.ps1
```

### Linux/macOS

```bash
source .venv/bin/activate
```

## 5. Install ML Dependencies

```bash
pip install -r requirements.txt
```

---

# 👨‍💼 Create Admin Account

From the server directory:

```bash
cd server
npm run seed:admin
```

The admin credentials should be configured through environment variables.

Do not publish real admin passwords in the repository.

---

# ▶️ Running the Application

The application consists of three services.

```text
Frontend       → 5173
Backend        → 5000
ML Service     → 8000
```

---

## 1. Start ML Service

Open Terminal 1:

```powershell
cd ml-service

.\.venv\Scripts\Activate.ps1

python -m uvicorn app.main:app --reload --port 8000
```

Using `python -m uvicorn` is recommended on Windows because it works even when the `uvicorn` executable is not directly available in PATH.

ML API:

```text
http://localhost:8000
```

Swagger documentation:

```text
http://localhost:8000/docs
```

---

## 2. Start Backend

Open Terminal 2:

```powershell
cd server
npm run dev
```

Backend:

```text
http://localhost:5000
```

API:

```text
http://localhost:5000/api
```

---

## 3. Start Frontend

Open Terminal 3:

```powershell
cd client
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

# 🧠 AI & ML Workflow

The prediction workflow is:

```text
Real Historical Mandi Prices
            ↓
       Data Validation
            ↓
      Data Cleaning
            ↓
    Feature Engineering
            ↓
 Chronological Train/Validation/Test
            ↓
 ┌──────────┬──────────────┬─────────────┐
 │ Baseline │ Linear       │ Random      │
 │          │ Regression   │ Forest      │
 └──────────┴──────────────┴─────────────┘
                       │
                       ▼
                    XGBoost
                       │
                       ▼
              Model Evaluation
                       │
                       ▼
              Best Model Selected
                       │
                       ▼
              Model Versioning
                       │
                       ▼
                FastAPI Service
```

---

# 📊 Prediction Features

The prediction dashboard supports:

* Crop selection
* Market selection
* Prediction date
* Unit selection
* Single-day prediction
* 7-day forecast
* 15-day forecast
* 30-day forecast
* Predicted price
* Price trend
* Reliability
* Expected price range
* Historical average
* Interactive charts
* Historical vs predicted prices

Frontend route:

```text
/predictions
```

---

# 🌦️ Smart Weather Dashboard

Frontend route:

```text
/weather
```

Features:

* Current weather
* 16-day forecast
* Historical weather
* Temperature analysis
* Rainfall analysis
* Humidity analysis
* Weather alerts
* Crop weather impact
* Weather-aware price prediction

---

# 👨‍💻 Admin ML Dashboard

Frontend route:

```text
/admin/ml-model
```

Admin capabilities:

* View model information
* View model metrics
* View monitoring statistics
* View prediction activity
* Retrain model
* View price-only model
* View weather-aware model
* Compare MAE
* Compare RMSE
* Compare R²
* View training records
* View improvement percentage
* Retrain weather models

---

# 📡 API Documentation

Base URL:

```text
http://localhost:5000/api
```

Protected endpoints require:

```http
Authorization: Bearer <token>
```

Refresh tokens are stored in an HTTP-only cookie.

---

## Health

| Method | Endpoint      | Description          |
| ------ | ------------- | -------------------- |
| GET    | `/api/health` | Backend health check |

---

## Authentication

| Method | Endpoint                          | Description            |
| ------ | --------------------------------- | ---------------------- |
| POST   | `/api/auth/register`              | Register farmer/buyer  |
| GET    | `/api/auth/verify-email/:token`   | Verify email           |
| POST   | `/api/auth/login`                 | Login                  |
| POST   | `/api/auth/refresh-token`         | Refresh access token   |
| POST   | `/api/auth/logout`                | Logout                 |
| POST   | `/api/auth/forgot-password`       | Request password reset |
| POST   | `/api/auth/reset-password/:token` | Reset password         |
| GET    | `/api/auth/profile`               | Get profile            |
| PUT    | `/api/auth/profile`               | Update profile         |

---

## User Profile

| Method | Endpoint                     | Description      |
| ------ | ---------------------------- | ---------------- |
| GET    | `/api/users/profile`         | Get full profile |
| PUT    | `/api/users/profile`         | Update profile   |
| PUT    | `/api/users/change-password` | Change password  |
| POST   | `/api/users/upload-avatar`   | Upload avatar    |

---

## Admin Users

| Method | Endpoint                      | Description           |
| ------ | ----------------------------- | --------------------- |
| GET    | `/api/admin/users`            | List users            |
| GET    | `/api/admin/users/stats`      | User statistics       |
| GET    | `/api/admin/users/:id`        | Get user              |
| PATCH  | `/api/admin/users/:id`        | Update user           |
| PATCH  | `/api/admin/users/:id/status` | Update account status |
| DELETE | `/api/admin/users/:id`        | Delete user           |

---

# 🤖 Prediction API

The React application communicates with the Node.js backend. The Node.js backend communicates with the FastAPI ML service.

| Method | Endpoint                        | Description        |
| ------ | ------------------------------- | ------------------ |
| POST   | `/api/predictions/predict`      | Single prediction  |
| POST   | `/api/predictions/forecast`     | Multi-day forecast |
| GET    | `/api/predictions/history`      | Prediction history |
| GET    | `/api/predictions/:id`          | Get prediction     |
| GET    | `/api/predictions/crop/:cropId` | Crop predictions   |

---

# 🔐 Admin ML API

| Method | Endpoint                | Description              |
| ------ | ----------------------- | ------------------------ |
| GET    | `/api/admin/ml/model`   | Model information        |
| GET    | `/api/admin/ml/stats`   | ML monitoring statistics |
| POST   | `/api/admin/ml/retrain` | Retrain model            |

The retraining endpoint requires:

* Admin authentication
* `ML_SERVICE_API_KEY`

---

# 🌦️ Weather API

| Method | Endpoint                | Description                              |
| ------ | ----------------------- | ---------------------------------------- |
| GET    | `/api/weather/current`  | Current weather                          |
| GET    | `/api/weather/forecast` | Weather forecast                         |
| GET    | `/api/weather/history`  | Historical weather                       |
| GET    | `/api/weather/alerts`   | Weather alerts                           |
| POST   | `/api/weather/impact`   | Crop weather impact + weather prediction |

---

# 🌦️ Admin Weather API

| Method | Endpoint                      | Description                 |
| ------ | ----------------------------- | --------------------------- |
| GET    | `/api/admin/weather/config`   | Weather configuration       |
| PUT    | `/api/admin/weather/config`   | Update configuration        |
| POST   | `/api/admin/weather/backfill` | Backfill historical weather |
| GET    | `/api/admin/weather/models`   | Weather model comparison    |
| POST   | `/api/admin/weather/train`    | Train weather models        |

---

# 🔒 Security

AgriPredict AI implements several security mechanisms:

* Password hashing with bcrypt
* Short-lived JWT access tokens
* Rotating refresh tokens
* Refresh-token hashes stored in MongoDB
* HTTP-only cookies
* SameSite cookies
* Secure cookies in production
* Helmet security headers
* CORS restrictions
* API rate limiting
* Authentication rate limiting
* NoSQL injection protection
* Server-side input validation
* Sanitization and normalization
* Server-side update-field whitelisting
* Graceful shutdown
* Production-safe error handling

---

# ⚠️ Environment & Secret Security

Never commit:

```text
.env
```

to GitHub.

The following values must remain private:

```text
JWT_ACCESS_SECRET
JWT_REFRESH_SECRET
ADMIN_PASSWORD
EMAIL_PASS
CLOUDINARY_API_SECRET
ML_SERVICE_API_KEY
DATA_GOV_API_KEY
WEATHER_API_KEY
```

Commit only:

```text
.env.example
```

Example `.gitignore`:

```gitignore
.env
.env.*
!.env.example

node_modules/
.venv/

__pycache__/
*.pyc

dist/
build/

models/
datasets/
data/raw/
reports/

*.joblib
*.pkl

coverage/
.vscode/
.idea/

*.log
```

---

# 📜 Available Scripts

## Backend

```bash
npm run dev
npm start
npm run seed:admin
npm run seed:data
npm test
```

## Frontend

```bash
npm run dev
npm run build
npm run preview
```

## ML Service

```bash
pip install -r requirements.txt

python -m training.export_dataset

python -m training.train --export

python -m training.eda

python -m uvicorn app.main:app --reload --port 8000

pytest -q

python -m training.export_weather_dataset

python -m training.train_comparison
```

---

# 🧪 Testing

ML service tests:

```bash
cd ml-service
pytest -q
```

Backend tests:

```bash
cd server
npm test
```

Frontend production build:

```bash
cd client
npm run build
```

---

# 📈 Future Roadmap

## Phase 6 — Smart Agricultural Advisory

Planned features:

* Crop recommendation
* Soil-based recommendations
* Weather-based recommendations
* Market-demand-based crop recommendations
* Sowing advisories
* Harvesting advisories
* Pest and disease insights
* Mandi-level price alerts
* State-level price alerts
* Email/SMS notifications
* Advanced ensemble forecasting
* Seasonal forecasting
* LSTM-based forecasting
* Richer agricultural sensor data

---

## Phase 7 — Marketplace & Community

Planned features:

* Farmer listings
* Buyer RFQs
* Direct negotiation
* Ratings and reviews
* Verified seller badges
* In-app chat
* Order management

---

## Phase 8 — Platform Growth

Planned features:

* Google OAuth
* SMS OTP verification
* Subscription plans
* Advanced admin analytics
* React Native mobile application
* Offline-first PWA
* Mobile agricultural tools

---

# 📊 Current Development Status

```text
Phase 1  ████████████████████  Complete
Phase 2  ████████████████████  Complete
Phase 3  ████████████████████  Complete
Phase 4  ████████████████████  Complete
Phase 5  ████████████████████  Complete

Phase 6  ░░░░░░░░░░░░░░░░░░░░  Planned
Phase 7  ░░░░░░░░░░░░░░░░░░░░  Planned
Phase 8  ░░░░░░░░░░░░░░░░░░░░  Planned
```




# 👨‍💻 Project

**AgriPredict AI**

AI-powered smart agriculture and crop market price prediction platform.

Built with:

```text
React
Node.js
Express.js
MongoDB
Python
FastAPI
Scikit-learn
XGBoost
Open-Meteo
data.gov.in
```

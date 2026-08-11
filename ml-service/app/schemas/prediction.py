from datetime import date

from pydantic import BaseModel, Field


class HistoryItem(BaseModel):
    date: str
    minPrice: float = Field(ge=0)
    maxPrice: float = Field(ge=0)
    modalPrice: float = Field(ge=0)
    unit: str = "Quintal"


class WeatherHistoryItem(BaseModel):
    """Observed daily weather used to build weather features.

    `date` is the observation date; `temperature` is the day's max
    temperature when observed. All rows must precede the prediction date.
    """

    date: str
    temperature: float | None = None
    humidity: float | None = None
    rainfall: float | None = None
    windSpeed: float | None = None


class PredictRequest(BaseModel):
    crop: str = Field(min_length=1)
    market: str = Field(min_length=1)
    state: str = Field(min_length=1)
    district: str = Field(min_length=1)
    date: date
    unit: str = "Quintal"
    history: list[HistoryItem] = Field(default_factory=list)


class WeatherPredictRequest(BaseModel):
    """Weather-aware prediction: price history plus observed weather history."""

    crop: str = Field(min_length=1)
    market: str = Field(min_length=1)
    state: str = Field(min_length=1)
    district: str = Field(min_length=1)
    date: date
    unit: str = "Quintal"
    history: list[HistoryItem] = Field(default_factory=list)
    weatherHistory: list[WeatherHistoryItem] = Field(default_factory=list)


class ForecastRequest(BaseModel):
    crop: str = Field(min_length=1)
    market: str = Field(min_length=1)
    state: str = Field(min_length=1)
    district: str = Field(min_length=1)
    startDate: date
    days: int = Field(ge=1, le=30)
    unit: str = "Quintal"
    history: list[HistoryItem] = Field(default_factory=list)


class PredictionResult(BaseModel):
    crop: str
    market: str
    state: str
    district: str
    date: str
    predictedPrice: float
    unit: str
    trend: str
    reliabilityScore: float
    recentAverage: float
    expectedRange: list[float]
    modelName: str
    modelVersion: str
    historyAvailable: int

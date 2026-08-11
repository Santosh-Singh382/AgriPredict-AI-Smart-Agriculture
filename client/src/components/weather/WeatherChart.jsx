import {
  Thermometer,
  Umbrella,
  Droplets,
  Loader2,
  CloudSun,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import ChartCard from '../admin/ChartCard.jsx';

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #1e293b',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#f1f5f9',
};

const AXIS_TICK = { fill: '#94a3b8', fontSize: 11 };

function formatAxisDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatValue(value, name) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  if (name === 'Max Temp' || name === 'Min Temp') return `${Math.round(value)}°C`;
  if (name === 'Rainfall') return `${Math.round(value)} mm`;
  if (name === 'Humidity') return `${Math.round(value)}%`;
  return value;
}

function TemperatureChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" vertical={false} />
        <XAxis dataKey="forecastDate" tick={AXIS_TICK} tickFormatter={formatAxisDate} minTickGap={24} />
        <YAxis tick={AXIS_TICK} width={40} tickFormatter={(value) => `${Math.round(value)}°`} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={formatValue} />
        <Legend />
        <Line
          type="monotone"
          dataKey="maxTemperature"
          name="Max Temp"
          stroke="#f59e0b"
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="minTemperature"
          name="Min Temp"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function RainfallChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" vertical={false} />
        <XAxis dataKey="forecastDate" tick={AXIS_TICK} tickFormatter={formatAxisDate} minTickGap={24} />
        <YAxis tick={AXIS_TICK} width={40} tickFormatter={(value) => `${Math.round(value)}`} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={formatValue} />
        <Legend />
        <Bar dataKey="rainfall" name="Rainfall" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
        <Line
          type="monotone"
          dataKey="precipitationProbability"
          name="Rain Probability"
          stroke="#8b5cf6"
          strokeWidth={2}
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function HumidityChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" vertical={false} />
        <XAxis dataKey="forecastDate" tick={AXIS_TICK} tickFormatter={formatAxisDate} minTickGap={24} />
        <YAxis tick={AXIS_TICK} width={40} tickFormatter={(value) => `${Math.round(value)}%`} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={formatValue} />
        <Legend />
        <Line
          type="monotone"
          dataKey="humidity"
          name="Humidity"
          stroke="#10b981"
          strokeWidth={2}
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export default function WeatherChart({ data, loading }) {
  const rows = data || [];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Temperature"
        subtitle="Daily min and max temperature"
        loading={loading}
        empty={rows.length === 0}
      >
        <TemperatureChart data={rows} />
      </ChartCard>
      <ChartCard
        title="Rainfall"
        subtitle="Daily rainfall and rain probability"
        loading={loading}
        empty={rows.length === 0}
      >
        <RainfallChart data={rows} />
      </ChartCard>
      <div className="lg:col-span-2">
        <ChartCard
          title="Humidity"
          subtitle="Daily average relative humidity"
          loading={loading}
          empty={rows.length === 0}
        >
          <HumidityChart data={rows} />
        </ChartCard>
      </div>
    </div>
  );
}

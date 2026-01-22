import { useState, useEffect } from 'react';
import { User } from '../App';
import { Database, RefreshCw, CheckCircle, AlertCircle, Activity, TrendingUp } from 'lucide-react';
import { scadaService } from '../services/scadaService';

interface ScadaIntegrationProps {
  currentUser: User;
}

interface ScadaDataPoint {
  parameter: string;
  value: string;
  timestamp: string;
  unit: string;
}

interface ScadaConfig {
  lastSync: string;
  syncFrequency: string;
  status: 'Connected' | 'Disconnected' | 'Error';
  dataPoints: ScadaDataPoint[];
}

export default function ScadaIntegration({ currentUser }: ScadaIntegrationProps) {
  const [config, setConfig] = useState<ScadaConfig | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFrequency, setSyncFrequency] = useState('Daily');
  const [apiEndpoint, setApiEndpoint] = useState('https://scada.stp-system.local/api/v1/data');
  const [apiKey, setApiKey] = useState('YOUR_SCADA_API_KEY_HERE');
  const [isLoading, setIsLoading] = useState(false);

  const fetchScadaData = async () => {
    setIsLoading(true);
    try {
      const [configData, dataPoints] = await Promise.all([
        scadaService.getConfig(),
        scadaService.getLatestData()
      ]);

      setConfig({
        ...configData,
        dataPoints: dataPoints
      });
    } catch (error) {
      console.error('Failed to fetch SCADA data:', error);
      // Fallback for demo if backend is not ready
      setConfig({
        lastSync: new Date().toISOString(),
        syncFrequency: 'Daily',
        status: 'Connected',
        dataPoints: []
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchScadaData();
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await fetchScadaData();
    } catch (error) {
      console.error('Failed to sync SCADA data:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Connected':
        return 'text-green-600 bg-green-50';
      case 'Disconnected':
        return 'text-gray-600 bg-gray-50';
      case 'Error':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Connected':
        return <CheckCircle className="w-4 h-4" />;
      case 'Error':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <Database className="w-4 h-4" />;
    }
  };

  const getParameterStatus = (parameter: string, value: string) => {
    const numValue = parseFloat(value);

    // Define acceptable ranges for different parameters
    const ranges: Record<string, { min: number; max: number }> = {
      'BOD Level': { min: 0, max: 30 },
      'COD Level': { min: 0, max: 50 },
      'pH Level': { min: 6.5, max: 8.5 },
      'Dissolved Oxygen': { min: 4, max: 8 },
      'Temperature': { min: 20, max: 35 }
    };

    const range = ranges[parameter];
    if (range) {
      if (numValue < range.min || numValue > range.max) {
        return 'warning';
      }
    }
    return 'normal';
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-gray-100">SCADA System Integration</h2>
          <p className="text-gray-400 mt-1">Monitor and sync real-time plant data</p>
        </div>
        <button
          onClick={handleSync}
          disabled={isSyncing}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Syncing...' : 'Sync Now'}
        </button>
      </div>

      {/* Connection Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-600 text-sm">Connection Status</p>
            {config && getStatusIcon(config.status)}
          </div>
          {config && (
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded text-sm ${getStatusColor(config.status)}`}>
              {config.status}
            </span>
          )}
        </div>

        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-600 text-sm">Last Sync</p>
            <Activity className="w-5 h-5 text-blue-600" />
          </div>
          <p className="text-gray-900">
            {config ? new Date(config.lastSync).toLocaleString() : 'Never'}
          </p>
        </div>

        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-600 text-sm">Sync Frequency</p>
            <TrendingUp className="w-5 h-5 text-purple-600" />
          </div>
          <p className="text-gray-900">{config?.syncFrequency || syncFrequency}</p>
        </div>
      </div>

      {/* Configuration */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <h3 className="text-gray-900 mb-4">Integration Configuration</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-700 mb-2">API Endpoint</label>
            <input
              type="text"
              value={apiEndpoint}
              onChange={(e) => setApiEndpoint(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="https://scada.example.com/api/v1"
            />
            <p className="text-xs text-gray-500 mt-1">Enter your SCADA system API endpoint</p>
          </div>

          <div>
            <label className="block text-sm text-gray-700 mb-2">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter API key"
            />
            <p className="text-xs text-gray-500 mt-1">Your SCADA API authentication key</p>
          </div>

          <div>
            <label className="block text-sm text-gray-700 mb-2">Sync Frequency</label>
            <select
              value={syncFrequency}
              onChange={(e) => setSyncFrequency(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="Hourly">Hourly</option>
              <option value="Every 6 Hours">Every 6 Hours</option>
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
            </select>
          </div>

          <div className="flex items-center gap-3 pt-4">
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              Save Configuration
            </button>
            <button className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">
              Test Connection
            </button>
          </div>
        </div>
      </div>

      {/* Real-time Data */}
      {isLoading ? (
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mx-auto mb-3"></div>
          <p className="text-gray-400">Loading SCADA data...</p>
        </div>
      ) : config && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-gray-900 mb-4">Real-time Parameters</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {config.dataPoints.map((dataPoint, index) => {
              const status = getParameterStatus(dataPoint.parameter, dataPoint.value);

              return (
                <div
                  key={index}
                  className={`p-4 rounded-lg border ${status === 'warning'
                    ? 'border-orange-200 bg-orange-50'
                    : 'border-gray-200 bg-gray-50'
                    }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <p className="text-sm text-gray-600">{dataPoint.parameter}</p>
                    {status === 'warning' && (
                      <AlertCircle className="w-4 h-4 text-orange-600" />
                    )}
                  </div>
                  <p className={`text-gray-900 mb-1 ${status === 'warning' ? 'text-orange-900' : ''
                    }`}>
                    {dataPoint.value} {dataPoint.unit}
                  </p>
                  <p className="text-xs text-gray-500">
                    {new Date(dataPoint.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-blue-600 mt-0.5" />
              <div>
                <p className="text-sm text-blue-900">Data Storage</p>
                <p className="text-xs text-blue-700 mt-1">
                  All synced data is stored locally for analytics and audit purposes. Historical data can be accessed through the Reports module.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Integration Info */}
      <div className="mt-6 bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-gray-900 mb-4">Integration Information</h3>

        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 text-xs">1</span>
            </div>
            <div>
              <p className="text-gray-900">Automatic Data Fetching</p>
              <p className="text-gray-600 mt-1">
                The system automatically fetches data from SCADA based on configured frequency. Data includes flow rates, quality parameters, and equipment status.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 text-xs">2</span>
            </div>
            <div>
              <p className="text-gray-900">Data Storage & Analytics</p>
              <p className="text-gray-600 mt-1">
                All fetched data is stored in the local database for historical analysis, trend monitoring, and compliance reporting.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 text-xs">3</span>
            </div>
            <div>
              <p className="text-gray-900">Alert Thresholds</p>
              <p className="text-gray-600 mt-1">
                System monitors critical parameters and highlights values outside acceptable ranges. Configure custom thresholds for automated alerts.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 text-xs">4</span>
            </div>
            <div>
              <p className="text-gray-900">Report Integration</p>
              <p className="text-gray-600 mt-1">
                SCADA data is automatically included in periodic reports, providing comprehensive plant performance insights.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
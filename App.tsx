
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sprout, Palette, RefreshCw, Download, LayoutDashboard, Bell, FileText } from 'lucide-react';
import SensorCard from './components/SensorCard.tsx';
import ControlPanel from './components/ControlPanel.tsx';
import WeatherWidget from './components/WeatherWidget.tsx';
import HistoryChart from './components/HistoryChart.tsx';
import WaterUsageChart from './components/WaterUsageChart.tsx';
import PlantStatus from './components/PlantStatus.tsx';
import AIAdvisor from './components/AIAdvisor.tsx';
import ProjectInfo from './components/ProjectInfo.tsx';
import { SensorData, SystemMode, PumpStatus, WeatherForecast, HistoryPoint, WaterLog, PlantConfig, AIActivityLog, ThemeConfig, ThemeColor } from './types.ts';
import { fetchLatestSensorData, fetchHistoryData, fetchWaterLogs, logWatering } from './services/sheetService.ts';
import { getGardenAdvice } from './services/geminiService.ts';
import { getRealWeather, THAI_PROVINCES } from './services/weatherService.ts';

const THEMES: Record<ThemeColor, ThemeConfig> = {
  emerald: {
    id: 'emerald',
    name: 'Nature Green',
    primary: 'emerald',
    bgGradient: 'from-emerald-500 to-teal-600',
    buttonClass: 'bg-emerald-500 hover:bg-emerald-600',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200'
  },
  blue: {
    id: 'blue',
    name: 'Ocean Blue',
    primary: 'blue',
    bgGradient: 'from-blue-500 to-indigo-600',
    buttonClass: 'bg-blue-500 hover:bg-blue-600',
    textClass: 'text-blue-800',
    borderClass: 'border-blue-200'
  },
  orange: {
    id: 'orange',
    name: 'Sunset Orange',
    primary: 'orange',
    bgGradient: 'from-orange-500 to-amber-600',
    buttonClass: 'bg-orange-500 hover:bg-orange-600',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200'
  },
  violet: {
    id: 'violet',
    name: 'Lavender',
    primary: 'violet',
    bgGradient: 'from-violet-500 to-fuchsia-600',
    buttonClass: 'bg-violet-500 hover:bg-violet-600',
    textClass: 'text-violet-800',
    borderClass: 'border-violet-200'
  }
};

const AI_CHECK_INTERVAL_MS = 300000;

function App() {
  const [mode, setMode] = useState<SystemMode>(SystemMode.AUTO);
  const [pumpStatus, setPumpStatus] = useState<PumpStatus>({ isOn: false, lastActive: null, currentVolumeTriggered: 0 });
  const [waterVolume, setWaterVolume] = useState<number>(500);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [currentThemeId, setCurrentThemeId] = useState<ThemeColor>('emerald');
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const theme = THEMES[currentThemeId];

  const [plantConfig, setPlantConfig] = useState<PlantConfig>({
    name: "Green Oak Lettuce",
    startDate: new Date(new Date().setDate(new Date().getDate() - 20)).toISOString().split('T')[0], 
    harvestDays: 45,
    plotSize: 2.5,
    quantity: 20,
    pumpFlowRate: 5
  });

  const [sensors, setSensors] = useState<SensorData>({
    soilMoisture: 0,
    temperature: 0,
    humidity: 0,
    timestamp: "-"
  });

  const [weather, setWeather] = useState<WeatherForecast>({
    temperature: 32,
    condition: 'Clear',
    rainChance: 10,
    location: THAI_PROVINCES[0].name,
    solarRadiation: 0
  });

  const [historyData, setHistoryData] = useState<HistoryPoint[]>([]);
  const [waterUsageData, setWaterUsageData] = useState<WaterLog[]>([]);
  const [aiCheckCountdown, setAiCheckCountdown] = useState(0);
  const [aiLog, setAiLog] = useState<AIActivityLog | null>(null);
  
  const isProcessingAI = useRef(false);

  const refreshData = async () => {
    setIsSyncing(true);
    try {
      const [latest, history, logs] = await Promise.all([
        fetchLatestSensorData(),
        fetchHistoryData(),
        fetchWaterLogs()
      ]);
      setSensors(latest);
      setHistoryData(history);
      setWaterUsageData(logs);
    } catch (err) {
      console.error("Refresh Error", err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    refreshData();
    const interval = setInterval(refreshData, 30000); 
    return () => clearInterval(interval);
  }, []);

  const triggerPump = useCallback(async (targetVolumeMl: number) => {
    setPumpStatus({ 
      isOn: true, 
      lastActive: new Date().toLocaleTimeString(),
      currentVolumeTriggered: targetVolumeMl
    });
    
    await logWatering(targetVolumeMl, mode === SystemMode.AUTO ? 'AI' : 'MANUAL');
    
    const flowRateMlPerSec = (plantConfig.pumpFlowRate * 1000) / 60;
    const durationMs = (targetVolumeMl / flowRateMlPerSec) * 1000;

    setTimeout(() => {
      setPumpStatus(prev => ({ ...prev, isOn: false, currentVolumeTriggered: 0 }));
      refreshData(); 
    }, durationMs);
  }, [mode, plantConfig.pumpFlowRate]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 font-sans text-slate-800">
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
           <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md bg-gradient-to-br ${theme.bgGradient}`}>
                <Sprout className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-tight">Smart Garden AI</h1>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider -mt-1">Intelligent Irrigation</p>
              </div>
           </div>
           
           <div className="flex items-center gap-2">
              <button onClick={refreshData} className={`p-2 rounded-full hover:bg-slate-100 ${isSyncing ? 'animate-spin' : ''}`}>
                <RefreshCw size={18} />
              </button>
              <button onClick={() => setShowThemeMenu(!showThemeMenu)} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
                <Palette size={20} />
              </button>
              {showThemeMenu && (
                <div className="absolute right-4 top-14 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden z-50 py-1">
                  {Object.values(THEMES).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => { setCurrentThemeId(t.id as ThemeColor); setShowThemeMenu(false); }}
                      className={`w-full text-left px-4 py-3 text-sm flex items-center gap-3 hover:bg-slate-50 ${currentThemeId === t.id ? 'font-bold bg-emerald-50' : ''}`}
                    >
                      <div className={`w-3 h-3 rounded-full bg-${t.primary}-500`}></div>
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
           </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8">
                <PlantStatus plant={plantConfig} theme={theme} />
            </div>
            <div className="lg:col-span-4">
                <WeatherWidget weather={weather} theme={theme} onLocationChange={() => {}} />
            </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SensorCard title="ความชื้นดิน" value={sensors.soilMoisture} unit="%" icon={RefreshCw} color="text-blue-500" bgColor="bg-blue-50" borderColor="border-blue-100" description="Target: 40-60%" />
          <SensorCard title="อุณหภูมิ" value={sensors.temperature} unit="°C" icon={RefreshCw} color="text-orange-500" bgColor="bg-orange-50" borderColor="border-orange-100" description="Max: 35°C" />
          <SensorCard title="ความชื้นอากาศ" value={sensors.humidity} unit="%" icon={RefreshCw} color="text-cyan-500" bgColor="bg-cyan-50" borderColor="border-cyan-100" description="Range: 60-80%" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
           <div className="lg:col-span-5 flex flex-col gap-6">
              <AIAdvisor sensors={sensors} weather={weather} plant={plantConfig} theme={theme} />
              <ControlPanel 
                  mode={mode} pumpStatus={pumpStatus} waterVolume={waterVolume} plantConfig={plantConfig} aiLog={aiLog} theme={theme}
                  onToggleMode={() => setMode(prev => prev === SystemMode.AUTO ? SystemMode.MANUAL : SystemMode.AUTO)}
                  onTogglePump={() => !pumpStatus.isOn && mode === SystemMode.MANUAL && triggerPump(waterVolume)}
                  onVolumeChange={setWaterVolume} onUpdatePlant={setPlantConfig} onRefresh={refreshData} aiCheckCountdown={aiCheckCountdown}
              />
           </div>
           <div className="lg:col-span-7 flex flex-col gap-6">
              <HistoryChart data={historyData} />
              <WaterUsageChart data={waterUsageData} />
           </div>
        </div>
        <ProjectInfo theme={theme} />
      </main>
    </div>
  );
}

export default App;

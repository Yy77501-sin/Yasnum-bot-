import React, { useState } from 'react';
import { Header } from './components/Header';
import { BotSimulator } from './components/BotSimulator';
import { CodeViewer } from './components/CodeViewer';
import { BotConfigurator } from './components/BotConfigurator';
import { DeploymentGuide } from './components/DeploymentGuide';
import { AdminDashboard } from './components/AdminDashboard';
import { BotConfig } from './types';
import { 
  Bot, Code2, Smartphone, Sliders, BookOpen, ShieldCheck, 
  Download, Sparkles, CheckCircle2, Globe, Heart
} from 'lucide-react';
import { downloadBotZip } from './utils/zipGenerator';

export default function App() {
  const [activeTab, setActiveTab] = useState<'simulator' | 'code' | 'config' | 'guide' | 'admin'>('simulator');
  const [config, setConfig] = useState<BotConfig>({
    botToken: '7123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxxx',
    adminId: '987654321',
    provider: 'sms_activate',
    providerApiKey: '98a7b6c5d4e3f210987654321fedcba0',
    profitMarginPercent: 30,
    fixedMarginUsd: 0.05,
    currency: '$',
    usdToLocalRate: 1,
    defaultCountry: 'us',
    channelUsername: '@VirtualNumsNews',
    supportUsername: '@VirtualNumsSupport',
    minimumDeposit: 1.0,
    enableReferrals: true,
    referralBonus: 10,
  });

  const [downloadingZip, setDownloadingZip] = useState(false);

  const handleQuickDownload = async () => {
    setDownloadingZip(true);
    try {
      await downloadBotZip(config);
    } finally {
      setTimeout(() => setDownloadingZip(false), 800);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-['Cairo',sans-serif]">
      {/* Top Header */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} config={config} />

      {/* Hero Quick Banner */}
      <div className="bg-gradient-to-b from-cyan-950/30 to-transparent border-b border-slate-900/60 py-4 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
            </span>
            <span>
              جميع ملفات البوت جاهزة للتحميل والتشغيل الفوري بلغة <strong>Python (Aiogram 3)</strong> و <strong>Node.js (Telegraf)</strong> مع دعم كامل لمزودات SMS-Activate و 5SIM.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('code')}
              className="text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 hover:underline text-xs"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>استعراض الأكواد المصدرية</span>
            </button>
            <span className="text-slate-600">|</span>
            <button
              onClick={() => setActiveTab('guide')}
              className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 hover:underline text-xs"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>دليل التثبيت السريع</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main App Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'simulator' && (
          <BotSimulator 
            config={config} 
            onOpenConfig={() => setActiveTab('config')} 
          />
        )}

        {activeTab === 'code' && (
          <CodeViewer config={config} />
        )}

        {activeTab === 'config' && (
          <BotConfigurator 
            config={config} 
            setConfig={setConfig} 
            onGoToSimulator={() => setActiveTab('simulator')} 
          />
        )}

        {activeTab === 'guide' && (
          <DeploymentGuide />
        )}

        {activeTab === 'admin' && (
          <AdminDashboard config={config} />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-cyan-400" />
            <span className="text-slate-400 font-semibold">منصة ملفات وكود بوت الأرقام الوهمية للتيليجرام</span>
          </div>
          <p className="text-slate-500">
            ملفات مفتوحة المصدر بالكامل وجاهزة للنشر والتعديل التجاري.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={handleQuickDownload}
              className="text-emerald-400 hover:text-emerald-300 font-bold transition flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل الحزمة الكاملة (ZIP)</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

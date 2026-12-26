import React from 'react';
import { Download } from 'lucide-react';
import { BotConfig } from '../types';
import { downloadBotZip } from '../utils/zipGenerator';

export type AppTab = 'simulator' | 'code' | 'config' | 'guide' | 'admin';

interface HeaderProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  config: BotConfig;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'simulator', label: 'واجهة البوت' },
  { id: 'code', label: 'ملفات الكود' },
  { id: 'config', label: 'الإعدادات' },
  { id: 'guide', label: 'دليل التشغيل' },
  { id: 'admin', label: 'لوحة الإدارة' },
];

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab, config }) => {
  const [downloading, setDownloading] = React.useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadBotZip(config);
    } finally {
      setTimeout(() => setDownloading(false), 600);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0b101b]/95 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-8 h-16">
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-md"
          >
            بوت الأرقام الوهمية
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}-tab`}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                    isActive
                      ? 'border-cyan-400 text-white font-semibold'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              id="btn-download-zip-top"
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'جاري التحضير...' : 'تحميل الملفات'}</span>
            </button>
          </div>
        </div>

        <nav className="flex md:hidden items-center gap-4 overflow-x-auto pb-2.5 no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-xs pb-1 border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'border-cyan-400 text-white font-semibold'
                    : 'border-transparent text-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};

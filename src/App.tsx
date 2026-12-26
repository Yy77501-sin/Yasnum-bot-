import React, { useState, useEffect, useCallback } from 'react';
import { Download } from 'lucide-react';
import { Header, AppTab } from './components/Header';
import { BotSimulator } from './components/BotSimulator';
import { CodeViewer } from './components/CodeViewer';
import { BotConfigurator } from './components/BotConfigurator';
import { DeploymentGuide } from './components/DeploymentGuide';
import { AdminDashboard } from './components/AdminDashboard';
import { ActiveVirtualNumber, BotConfig, OrderRecord } from './types';
import { downloadBotZip } from './utils/zipGenerator';

const STORAGE_KEY_CONFIG = 'vn_bot_config_v1';
const STORAGE_KEY_BALANCE = 'vn_bot_balance_v1';
const STORAGE_KEY_ORDERS = 'vn_bot_orders_v1';

const DEFAULT_CONFIG: BotConfig = {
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
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('simulator');
  const [isBotRunning, setIsBotRunning] = useState<boolean>(true);
  const [config, setConfig] = useState<BotConfig>(() =>
    readStorage<BotConfig>(STORAGE_KEY_CONFIG, DEFAULT_CONFIG)
  );
  const [userBalance, setUserBalance] = useState<number>(() =>
    readStorage<number>(STORAGE_KEY_BALANCE, 5.0)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readStorage<OrderRecord[]>(STORAGE_KEY_ORDERS, [])
  );
  const [activeNumber, setActiveNumber] = useState<ActiveVirtualNumber | null>(null);
  const [lastBroadcast, setLastBroadcast] = useState<{ id: number; text: string } | null>(
    null
  );
  const [downloadingZip, setDownloadingZip] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
    } catch {}
  }, [config]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_BALANCE, JSON.stringify(userBalance));
    } catch {}
  }, [userBalance]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
    } catch {}
  }, [orders]);

  const handleAdjustBalance = useCallback((delta: number) => {
    setUserBalance((prev) => Math.max(0, Math.round((prev + delta) * 100) / 100));
  }, []);

  const handleCreateOrder = useCallback((order: ActiveVirtualNumber) => {
    setActiveNumber(order);
    const record: OrderRecord = {
      id: order.orderId,
      phoneNumber: order.phoneNumber,
      countryName: order.country.nameAr,
      countryFlag: order.country.flag,
      serviceName: order.service.nameAr,
      cost: order.cost,
      status: order.status,
      smsCode: order.smsCode,
      createdAt: order.createdAt,
    };
    setOrders((prev) => [record, ...prev]);
  }, []);

  const handleUpdateActiveOrder = useCallback(
    (
      updater: (prev: ActiveVirtualNumber | null) => ActiveVirtualNumber | null,
      orderStatus?: OrderRecord['status'],
      smsCode?: string | null
    ) => {
      setActiveNumber((prev) => {
        const next = updater(prev);
        if (prev && orderStatus) {
          setOrders((list) =>
            list.map((o) =>
              o.id === prev.orderId
                ? {
                    ...o,
                    status: orderStatus,
                    smsCode: smsCode !== undefined ? smsCode : o.smsCode,
                  }
                : o
            )
          );
        }
        return next;
      });
    },
    []
  );

  const handleBroadcast = useCallback((text: string) => {
    setLastBroadcast({ id: Date.now(), text });
  }, []);

  const handleQuickDownload = async () => {
    setDownloadingZip(true);
    try {
      await downloadBotZip(config);
    } finally {
      window.setTimeout(() => setDownloadingZip(false), 600);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} config={config} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'simulator' && (
          <BotSimulator
            config={config}
            isBotRunning={isBotRunning}
            onToggleBot={setIsBotRunning}
            userBalance={userBalance}
            onAdjustBalance={handleAdjustBalance}
            activeNumber={activeNumber}
            orders={orders}
            onCreateOrder={handleCreateOrder}
            onUpdateActiveOrder={handleUpdateActiveOrder}
            onOpenConfig={() => setActiveTab('config')}
            lastBroadcast={lastBroadcast}
          />
        )}

        {activeTab === 'code' && <CodeViewer config={config} />}

        {activeTab === 'config' && (
          <BotConfigurator
            config={config}
            setConfig={setConfig}
            onGoToSimulator={() => setActiveTab('simulator')}
          />
        )}

        {activeTab === 'guide' && <DeploymentGuide />}

        {activeTab === 'admin' && (
          <AdminDashboard
            config={config}
            isBotRunning={isBotRunning}
            onToggleBot={setIsBotRunning}
            userBalance={userBalance}
            orders={orders}
            onAdjustBalance={handleAdjustBalance}
            onBroadcast={handleBroadcast}
            onGoToSimulator={() => setActiveTab('simulator')}
          />
        )}
      </main>

      <footer className="mt-auto border-t border-slate-800/80 bg-[#090d16] py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>بوت الأرقام الوهمية للتيليجرام · جاهز للتعديل والتطوير</span>
          <button
            type="button"
            onClick={handleQuickDownload}
            disabled={downloadingZip}
            className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-semibold transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloadingZip ? 'جاري التحضير...' : 'تحميل الحزمة (ZIP)'}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

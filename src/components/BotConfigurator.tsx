import React from 'react';
import { 
  Sliders, Shield, Key, DollarSign, Percent, Send, 
  HelpCircle, RefreshCw, CheckCircle2, AlertTriangle, Sparkles, ExternalLink
} from 'lucide-react';
import { BotConfig } from '../types';
import { SERVICES } from '../data/countriesAndServices';

interface BotConfiguratorProps {
  config: BotConfig;
  setConfig: React.Dispatch<React.SetStateAction<BotConfig>>;
  onGoToSimulator: () => void;
}

export const BotConfigurator: React.FC<BotConfiguratorProps> = ({ config, setConfig, onGoToSimulator }) => {
  const handleChange = (field: keyof BotConfig, value: any) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
  };

  const handleFillDemo = () => {
    setConfig({
      botToken: '7192847510:AAH_DemoKeyVirtualNumberBotLive123',
      adminId: '987654321',
      provider: 'sms_activate',
      providerApiKey: '98a7b6c5d4e3f210987654321fedcba0',
      profitMarginPercent: 35,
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
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-bold text-white">إعدادات وتخصيص البوت والمفاتيح</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            قم بضبط التوكن ومفتاح المزود ونسب الأرباح. ستنعكس هذه التغييرات تلقائياً في جميع ملفات الكود والمحاكي!
          </p>
        </div>

        <button
          id="btn-fill-demo-config"
          onClick={handleFillDemo}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-semibold border border-cyan-500/30 transition active:scale-95 whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4" />
          <span>ملء بيانات تجريبية جاهزة</span>
        </button>
      </div>

      {/* Main Form Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: API & Telegram Auth */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Telegram Settings */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
              <Send className="w-4 h-4 text-cyan-400" />
              <span>1. إعدادات حساب التيليجرام (Telegram Bot)</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  توكن البوت (BOT_TOKEN) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={config.botToken}
                  onChange={(e) => handleChange('botToken', e.target.value)}
                  placeholder="مثال: 7123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  احصل عليه من بوت <strong>@BotFather</strong> على التيليجرام عبر أمر <code className="text-cyan-400">/newbot</code>.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    معرف الأدمن (ADMIN_ID) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={config.adminId}
                    onChange={(e) => handleChange('adminId', e.target.value)}
                    placeholder="مثال: 123456789"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    يمكنك معرفة الآيدي الخاص بك عبر <strong>@userinfobot</strong>
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    معرف قناة البوت (Username)
                  </label>
                  <input
                    type="text"
                    value={config.channelUsername}
                    onChange={(e) => handleChange('channelUsername', e.target.value)}
                    placeholder="مثال: @MyNumbersChannel"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  حساب الدعم الفني (SUPPORT_USERNAME)
                </label>
                <input
                  type="text"
                  value={config.supportUsername}
                  onChange={(e) => handleChange('supportUsername', e.target.value)}
                  placeholder="مثال: @VirtualNumsSupport"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Card 2: SMS Provider Settings */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
              <Key className="w-4 h-4 text-amber-400" />
              <span>2. إعدادات مزود الأرقام (SMS Activation Provider)</span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  اختر مزود الأرقام (Provider API)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'sms_activate', name: 'SMS-Activate', url: 'sms-activate.org' },
                    { id: 'fivesim', name: '5SIM.net', url: '5sim.net' },
                    { id: 'vaksms', name: 'VAK-SMS', url: 'vak-sms.com' },
                    { id: 'smshub', name: 'SMS-Hub', url: 'smshub.org' },
                  ].map((prov) => (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => handleChange('provider', prov.id)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold transition text-center flex flex-col items-center gap-1 ${
                        config.provider === prov.id
                          ? 'bg-cyan-500/10 border-cyan-500 text-cyan-300 shadow-sm'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      <span>{prov.name}</span>
                      <span className="text-[10px] text-slate-500 font-mono">{prov.url}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  مفتاح الـ API الخاص بالمزود (SMS_API_KEY)
                </label>
                <input
                  type="password"
                  value={config.providerApiKey}
                  onChange={(e) => handleChange('providerApiKey', e.target.value)}
                  placeholder="مثال: 98a7b6c5d4e3f210987654321fedcba0"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  يتم استخراجه من صفحة الملف الشخصي Profile في موقع المزود المختار.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Pricing Engine & Profit Margins */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              <span>3. محرك التسعير وهامش الربح</span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                  <span>نسبة الربح المضافة (%):</span>
                  <span className="text-emerald-400 font-mono font-bold text-sm">+{config.profitMarginPercent}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="150"
                  step="5"
                  value={config.profitMarginPercent}
                  onChange={(e) => handleChange('profitMarginPercent', parseInt(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>0% (سعر التكلفة)</span>
                  <span>50%</span>
                  <span>100% (مضاعفة)</span>
                  <span>150%</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    العملة المعروضة
                  </label>
                  <select
                    value={config.currency}
                    onChange={(e) => handleChange('currency', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="$">دولار ($ USD)</option>
                    <option value="ر.س">ريال سعودي (SAR)</option>
                    <option value="ج.م">جنيه مصري (EGP)</option>
                    <option value="د.ع">دينار عراقي (IQD)</option>
                    <option value="د.إ">درهم إماراتي (AED)</option>
                    <option value="€">يورو (€ EUR)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    عمولة الإحالة (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={config.referralBonus}
                    onChange={(e) => handleChange('referralBonus', parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              {/* Price Simulation Table */}
              <div className="pt-3 border-t border-slate-800">
                <span className="text-xs font-bold text-slate-300 block mb-2">
                  📊 معاينة الأسعار للمستخدمين بعد إضافة هامش الربح:
                </span>
                <div className="bg-slate-950 rounded-xl p-3 border border-slate-800/80 space-y-2 text-xs">
                  {SERVICES.slice(0, 4).map((srv) => {
                    const base = srv.basePrice;
                    const final = Math.round((base * (1 + config.profitMarginPercent / 100) + config.fixedMarginUsd) * 100) / 100;
                    const profit = Math.round((final - base) * 100) / 100;

                    return (
                      <div key={srv.id} className="flex items-center justify-between py-1 border-b border-slate-900 last:border-0">
                        <span className="text-slate-300 font-medium">{srv.nameAr}</span>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-slate-500 line-through text-[11px]">${base.toFixed(2)}</span>
                          <span className="text-emerald-400 font-bold">{final.toFixed(2)} {config.currency}</span>
                          <span className="text-[10px] text-cyan-400 bg-cyan-950/80 px-1 rounded">ربح +${profit.toFixed(2)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Test in Simulator Button */}
              <button
                id="btn-apply-and-simulate"
                onClick={onGoToSimulator}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-cyan-500/20 transition active:scale-95 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظ وتجربة الإعدادات في محاكي البوت</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

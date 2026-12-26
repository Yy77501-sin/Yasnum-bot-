import React, { useState } from 'react';
import { 
  BookOpen, Terminal, Smartphone, Cloud, Laptop, 
  CheckCircle, Copy, Check, ExternalLink, HelpCircle, AlertCircle
} from 'lucide-react';

export const DeploymentGuide: React.FC = () => {
  const [activePlatform, setActivePlatform] = useState<'vps' | 'termux' | 'cloud' | 'windows' | 'botfather'>('vps');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copySnippet = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">دليل تشغيل ونشر البوت خطوة بخطوة</h2>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          اختر المنصة التي تريد تشغيل البوت عليها لمعرفة الأوامر والخطوات الدقيقة:
        </p>

        {/* Platform Tabs */}
        <div className="flex flex-wrap gap-2 mt-4">
          {[
            { id: 'vps', label: 'سيرفر VPS لينكس (Ubuntu)', icon: Terminal },
            { id: 'termux', label: 'هاتف أندرويد (تطبيق Termux)', icon: Smartphone },
            { id: 'cloud', label: 'استضافة سحابية مجانية (Render/Railway)', icon: Cloud },
            { id: 'windows', label: 'كمبيوتر ويندوز (Windows)', icon: Laptop },
            { id: 'botfather', label: 'إعدادات @BotFather', icon: HelpCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activePlatform === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActivePlatform(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-500/20'
                    : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Guide Content */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
        {activePlatform === 'vps' && (
          <div className="space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Terminal className="w-5 h-5 text-cyan-400" />
                <span>تشغيل البوت على سيرفر Linux VPS (Ubuntu / Debian) ليعمل 24/7</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                هذه هي الطريقة الاحترافية والأكثر استقراراً لتشغيل البوت باستمرار بدون توقف.
              </p>
            </div>

            {/* Steps */}
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-cyan-300">1. تحديث السيرفر وتثبيت بايثون:</h4>
                <div className="relative group">
                  <pre className="bg-slate-950 p-3.5 rounded-xl text-xs font-mono text-emerald-400 overflow-x-auto border border-slate-800">
{`sudo apt update && sudo apt upgrade -y
sudo apt install -y python3 python3-pip python3-venv screen git`}
                  </pre>
                  <button
                    onClick={() => copySnippet(`sudo apt update && sudo apt upgrade -y\nsudo apt install -y python3 python3-pip python3-venv screen git`)}
                    className="absolute top-2.5 left-2.5 p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  >
                    {copiedCode?.includes('sudo apt update') ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-cyan-300">2. رفع ملفات البوت وتثبيت المكتبات المطلوبة:</h4>
                <div className="relative group">
                  <pre className="bg-slate-950 p-3.5 rounded-xl text-xs font-mono text-emerald-400 overflow-x-auto border border-slate-800">
{`# انتقل لمجلد البوت وثبت المتطلبات
pip3 install -r requirements.txt`}
                  </pre>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-cyan-300">3. تشغيل البوت في الخلفية عبر Screen:</h4>
                <div className="relative group">
                  <pre className="bg-slate-950 p-3.5 rounded-xl text-xs font-mono text-emerald-400 overflow-x-auto border border-slate-800">
{`# افتح جلسة تشغيل دائمة
screen -S virtual_bot

# شغل البوت
python3 bot.py

# للخروج من الجلسة مع بقاء البوت يعمل، اضغط من الكيبورد:
# CTRL + A ثم اضغط D`}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}

        {activePlatform === 'termux' && (
          <div className="space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-400" />
                <span>تشغيل البوت مجاناً من هاتف أندرويد عبر تطبيق Termux</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                يمكنك تشغيل البوت مباشرة من هاتفك بدون الحاجة لكمبيوتر أو سيرفر مدفوع!
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-cyan-300">1. ثبت بايثون في Termux:</h4>
                <pre className="bg-slate-950 p-3.5 rounded-xl text-xs font-mono text-emerald-400 overflow-x-auto border border-slate-800">
{`pkg update && pkg upgrade -y
pkg install -y python git nano`}
                </pre>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-cyan-300">2. تثبيت المكتبات وتشغيل البوت:</h4>
                <pre className="bg-slate-950 p-3.5 rounded-xl text-xs font-mono text-emerald-400 overflow-x-auto border border-slate-800">
{`pip install aiogram aiohttp aiosqlite python-dotenv requests
python bot.py`}
                </pre>
              </div>
            </div>
          </div>
        )}

        {activePlatform === 'cloud' && (
          <div className="space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Cloud className="w-5 h-5 text-blue-400" />
                <span>إعدادات النشر الصحيحة على Render.com</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                اختر ماذا تريد تشغيله على Render وانسخ الأوامر كما هي في صفحة Settings:
              </p>
            </div>

            <div className="space-y-4 text-xs text-slate-300">
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <span className="font-bold text-white text-sm block">
                  1. لتشغيل هذه الواجهة (Web Service)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-slate-400 block">Build Command:</span>
                    <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 font-mono text-emerald-400">
                      <span dir="ltr">npm install && npm run build</span>
                      <button
                        type="button"
                        onClick={() => copySnippet('npm install && npm run build')}
                        className="text-slate-400 hover:text-white shrink-0"
                        title="نسخ"
                      >
                        {copiedCode === 'npm install && npm run build' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-slate-400 block">Start Command:</span>
                    <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 font-mono text-emerald-400">
                      <span dir="ltr">npm start</span>
                      <button
                        type="button"
                        onClick={() => copySnippet('npm start')}
                        className="text-slate-400 hover:text-white shrink-0"
                        title="نسخ"
                      >
                        {copiedCode === 'npm start' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
                <p className="text-slate-400">
                  اترك خانة <strong className="text-slate-200">Pre-Deploy Command</strong> فارغة.
                </p>
              </div>

              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <span className="font-bold text-white text-sm block">
                  2. لتشغيل بوت التيليجرام الفعلي (bot.py) — Background Worker
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-slate-400 block">Build Command:</span>
                    <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 font-mono text-amber-300">
                      <span dir="ltr">pip install -r requirements.txt</span>
                      <button
                        type="button"
                        onClick={() => copySnippet('pip install -r requirements.txt')}
                        className="text-slate-400 hover:text-white shrink-0"
                        title="نسخ"
                      >
                        {copiedCode === 'pip install -r requirements.txt' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-slate-400 block">Start Command:</span>
                    <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 font-mono text-amber-300">
                      <span dir="ltr">python3 bot.py</span>
                      <button
                        type="button"
                        onClick={() => copySnippet('python3 bot.py')}
                        className="text-slate-400 hover:text-white shrink-0"
                        title="نسخ"
                      >
                        {copiedCode === 'python3 bot.py' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
                <p className="text-slate-300">
                  ثم افتح تبويب <strong className="text-cyan-300">Environment</strong> من القائمة الجانبية في Render وأضف المفاتيح:
                  <code className="mx-1 text-amber-300">BOT_TOKEN</code>
                  و
                  <code className="mx-1 text-amber-300">SMS_API_KEY</code>
                  و
                  <code className="mx-1 text-amber-300">ADMIN_ID</code>.
                </p>
              </div>
            </div>
          </div>
        )}

        {activePlatform === 'windows' && (
          <div className="space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Laptop className="w-5 h-5 text-amber-400" />
                <span>تشغيل البوت على كمبيوتر بنظام ويندوز Windows</span>
              </h3>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <p>1. قم بتنزيل ملف الـ ZIP بالضغط على زر "تحميل الملفات" أعلى الصفحة وفك الضغط عنه.</p>
              <p>2. تأكد من تثبيت بايثون من الموقع الرسمي <a href="https://python.org" target="_blank" rel="noreferrer" className="text-cyan-400 underline">python.org</a> مع تفعيل خيار <strong>Add Python to PATH</strong>.</p>
              <p>3. اضغط مرتين على ملف <strong>run.bat</strong> وسيقوم تلقائياً بتثبيت الحزم وتشغيل البوت فوراً!</p>
            </div>
          </div>
        )}

        {activePlatform === 'botfather' && (
          <div className="space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-cyan-400" />
                <span>أوامر وضبط إعدادات البوت في @BotFather</span>
              </h3>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <span className="font-bold text-white block">الأوامر المقترحة لإضافتها في البوت:</span>
                <p className="text-slate-400">أرسل الأمر <code className="text-cyan-400">/setcommands</code> للبوت فاذر ثم اختر بوتك وأرسل التالي:</p>
                <pre className="bg-slate-900 p-3 rounded-lg text-amber-300 font-mono">
{`start - بدء البوت والقائمة الرئيسية
buy - طلب وشراء رقم وهمي جديد
numbers - عرض أرقامي النشطة
deposit - شحن رصيد المحفظة
profile - حسابي والرصيد المتاح
admin - لوحة إدارة البوت (للأدمن فقط)`}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

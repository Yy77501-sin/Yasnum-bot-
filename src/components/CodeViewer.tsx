import React, { useState } from 'react';
import { 
  FileCode, Copy, Check, Download, Search, FileText, 
  Terminal, Settings, BookOpen, Layers, Sparkles
} from 'lucide-react';
import { BOT_FILES } from '../data/botFiles';
import { BotConfig, CodeFile } from '../types';
import { downloadBotZip } from '../utils/zipGenerator';

interface CodeViewerProps {
  config: BotConfig;
}

export const CodeViewer: React.FC<CodeViewerProps> = ({ config }) => {
  const [selectedFileName, setSelectedFileName] = useState<string>('bot.py');
  const [copied, setCopied] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDownloadingAll, setIsDownloadingAll] = useState<boolean>(false);

  const activeFile = BOT_FILES.find((f) => f.name === selectedFileName) || BOT_FILES[0];
  const fileContent = activeFile.content(config);

  const handleCopy = () => {
    navigator.clipboard.writeText(fileContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = async () => {
    setIsDownloadingAll(true);
    try {
      await downloadBotZip(config);
    } finally {
      setTimeout(() => setIsDownloadingAll(false), 800);
    }
  };

  const lines = fileContent.split('\n');

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.py')) return <span className="text-amber-400 font-mono text-xs font-bold">PY</span>;
    if (fileName.endsWith('.js')) return <span className="text-yellow-400 font-mono text-xs font-bold">JS</span>;
    if (fileName === '.env') return <Settings className="w-4 h-4 text-emerald-400" />;
    if (fileName.endsWith('.md')) return <BookOpen className="w-4 h-4 text-cyan-400" />;
    if (fileName === 'Dockerfile') return <Layers className="w-4 h-4 text-blue-400" />;
    return <Terminal className="w-4 h-4 text-slate-400" />;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* Top Banner with Actions */}
      <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileCode className="w-5 h-5 text-cyan-400" />
            <h3 className="font-bold text-white text-base sm:text-lg">
              مستكشف الملفات البرمجية الجاهزة للبوت
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            جميع الملفات مهيأة ومكتوبة بأحدث المعايير مع تعليقات وشرح عربي كامل.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            id="btn-copy-code"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition shadow"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-300" />}
            <span>{copied ? 'تم النسخ بنجاح!' : 'نسخ هذا الملف'}</span>
          </button>

          <button
            id="btn-download-single"
            onClick={handleDownloadSingle}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold border border-cyan-500/30 transition shadow"
          >
            <Download className="w-4 h-4" />
            <span>تحميل ({activeFile.name})</span>
          </button>

          <button
            id="btn-download-zip-viewer"
            onClick={handleDownloadAll}
            disabled={isDownloadingAll}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 transition active:scale-95 disabled:opacity-50"
          >
            <Download className={`w-4 h-4 ${isDownloadingAll ? 'animate-bounce' : ''}`} />
            <span>{isDownloadingAll ? 'جاري الضغط...' : 'تحميل الكل (ZIP)'}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: File List Sidebar + Code Content */}
      <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-800 min-h-[550px]">
        {/* Files Navigation Sidebar */}
        <div className="md:col-span-4 lg:col-span-3 p-3 sm:p-4 bg-slate-950/40 space-y-1">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 mb-1">
            ملفات المشروع ({BOT_FILES.length})
          </div>

          {BOT_FILES.map((file) => {
            const isSelected = file.name === selectedFileName;
            return (
              <button
                key={file.name}
                onClick={() => setSelectedFileName(file.name)}
                className={`w-full text-right p-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-between gap-2 border ${
                  isSelected
                    ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-300 shadow-sm'
                    : 'border-transparent text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <div className="w-5 h-5 rounded flex items-center justify-center bg-slate-900 border border-slate-800">
                    {getFileIcon(file.name)}
                  </div>
                  <span className="font-mono truncate">{file.name}</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-400 font-mono">
                  {file.language}
                </span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-800/80 p-2 text-xs text-slate-400 space-y-2">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>ميزة التحديث التلقائي:</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              عند تعديل التوكن أو الأسعار في تبويب "الإعدادات"، يتم تحديث الأكواد في جميع هذه الملفات بشكل فوري ومباشر!
            </p>
          </div>
        </div>

        {/* Code Content & Line Numbers */}
        <div className="md:col-span-8 lg:col-span-9 flex flex-col bg-slate-950">
          {/* File Top Meta */}
          <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-white">{activeFile.name}</span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400">{activeFile.description}</span>
            </div>
            <span className="font-mono text-slate-400">{lines.length} سطر</span>
          </div>

          {/* Code Viewer Body */}
          <div className="flex-1 p-4 overflow-x-auto font-mono text-xs leading-relaxed selection:bg-cyan-500/30">
            <pre className="text-slate-200">
              {lines.map((line, idx) => (
                <div key={idx} className="table-row hover:bg-slate-900/60 transition-colors">
                  <span className="table-cell pr-4 pl-3 text-right select-none text-slate-600 text-[11px]">
                    {idx + 1}
                  </span>
                  <span className="table-cell whitespace-pre">
                    {/* Basic color highlighting for keywords */}
                    {line.startsWith('#') || line.startsWith('//') ? (
                      <span className="text-slate-500 italic">{line}</span>
                    ) : line.includes('import ') || line.includes('from ') || line.includes('def ') || line.includes('async ') || line.includes('class ') || line.includes('const ') ? (
                      <span className="text-cyan-400">{line}</span>
                    ) : line.includes('BOT_TOKEN') || line.includes('API_KEY') || line.includes('ADMIN_ID') ? (
                      <span className="text-amber-300 font-bold">{line}</span>
                    ) : (
                      <span>{line}</span>
                    )}
                  </span>
                </div>
              ))}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

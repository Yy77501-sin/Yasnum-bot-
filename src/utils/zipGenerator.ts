import JSZip from 'jszip';
import { BOT_FILES } from '../data/botFiles';
import { BotConfig } from '../types';

export async function downloadBotZip(config: BotConfig, fileName = 'telegram-virtual-numbers-bot.zip') {
  const zip = new JSZip();

  BOT_FILES.forEach((file) => {
    zip.file(file.name, file.content(config));
  });

  // إضافة ملفات إضافية مساعدة مثل run.sh و run.bat
  zip.file(
    'run.sh',
    `#!/bin/bash
echo "🚀 جاري تشغيل بوت التيليجرام للأرقام الوهمية..."
pip install -r requirements.txt
python3 bot.py
`
  );

  zip.file(
    'run.bat',
    `@echo off
chcp 65001
echo جاري تشغيل البوت على ويندوز...
pip install -r requirements.txt
python bot.py
pause
`
  );

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

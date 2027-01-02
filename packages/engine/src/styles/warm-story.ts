import type { StylePack } from './types.js';

export const WARM_STORY_STYLE: StylePack = {
  id: 'warm-story',
  label: '暖色手记 · Warm Story',
  strokeWidth: 3.2,
  cardRadius: 24,
  fontSans:
    '-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif',
  fontMono: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
  palette: {
    ink: '#3A2E28',
    soft: '#6B5A4E',
    muted: '#9C8A7A',
    faint: '#DDD0BF',
    paper: '#FBF5EA',
    accent: '#C0782E',
    accentF: '#F7E2C3',
    blue: '#2F6E72',
    blueF: '#D7EAE8',
    green: '#4C8759',
    greenF: '#D8EAD6',
    orange: '#C0782E',
    orangeF: '#F7E2C3',
    red: '#B2452F',
    redF: '#F5D5CB',
  },
  frameBg:
    'radial-gradient(1260px 820px at 36% 30%, #FCF6EB 0%, #F3E8D4 65%, #EADAC0 100%)',
  gridCss:
    'radial-gradient(rgba(120, 95, 70, 0.14) 1.4px, transparent 1.6px) 0 0 / 40px 40px',
  cardBg: 'rgba(255, 252, 245, 0.94)',
  cardBorder: 'rgba(94, 80, 66, 0.16)',
  cardShadow: '0 18px 46px rgba(45, 32, 20, 0.08)',
  subBg: 'rgba(255, 250, 240, 0.94)',
  subText: '#3A2E28',
  subBorder: 'rgba(170, 135, 100, 0.28)',
};

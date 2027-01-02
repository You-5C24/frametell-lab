import type { StylePack } from './types.js';

export const TECH_DARK_STYLE: StylePack = {
  id: 'tech-dark',
  label: '工程暗夜 · Tech Dark',
  strokeWidth: 2.6,
  cardRadius: 18,
  fontSans:
    '-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif',
  fontMono: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
  palette: {
    ink: '#E8E6E1',
    soft: '#A9ADB1',
    muted: '#73797F',
    faint: '#33383E',
    paper: '#1B1E22',
    accent: '#4FBFAE',
    accentF: '#173330',
    blue: '#4FBFAE',
    blueF: '#173330',
    green: '#8DC27C',
    greenF: '#1E2D1D',
    orange: '#E3A64B',
    orangeF: '#2E2516',
    red: '#E2705F',
    redF: '#311D1B',
  },
  frameBg:
    'radial-gradient(1400px 920px at 50% 38%, #1C2024 0%, #14171A 60%, #0F1114 100%)',
  gridCss:
    'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px) 0 0 / 48px 48px, ' +
    'linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px) 0 0 / 48px 48px',
  cardBg: 'rgba(29, 33, 38, 0.94)',
  cardBorder: 'rgba(255, 255, 255, 0.11)',
  cardShadow: '0 22px 54px rgba(0, 0, 0, 0.42)',
  subBg: 'rgba(22, 25, 29, 0.92)',
  subText: '#F3F1EC',
  subBorder: 'rgba(79, 191, 174, 0.3)',
};

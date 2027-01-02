export type PaletteToken =
  | 'ink'
  | 'soft'
  | 'muted'
  | 'faint'
  | 'paper'
  | 'accent'
  | 'accentF'
  | 'blue'
  | 'blueF'
  | 'green'
  | 'greenF'
  | 'orange'
  | 'orangeF'
  | 'red'
  | 'redF';

export type PaletteMap = Record<PaletteToken, string>;

export interface StylePack {
  readonly id: string;
  readonly label: string;
  readonly strokeWidth: number;
  readonly cardRadius: number;
  readonly fontSans: string;
  readonly fontMono: string;
  readonly palette: PaletteMap;
  readonly frameBg: string;
  readonly gridCss: string;
  readonly cardBg: string;
  readonly cardBorder: string;
  readonly cardShadow: string;
  readonly subBg: string;
  readonly subText: string;
  readonly subBorder: string;
}

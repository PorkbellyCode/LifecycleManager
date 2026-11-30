export type ColorName =
  'bg' | 'ink' | 'muted' | 'line' | 'fill' | 'primary' | 'success' | 'danger' | 'onPrimary';
export type ThemeColors = Record<ColorName, string>;
export declare const palette: { light: ThemeColors; dark: ThemeColors };
export declare const fontSize: {
  caption: number;
  body: number;
  title: number;
  largeTitle: number;
  display: number;
};

import { theme as antdTheme, type ThemeConfig } from 'antd';

export const fonts = {
  heading: "'Cormorant Garamond', 'Palatino Linotype', Georgia, serif",
  display: "'Cormorant SC', 'Cormorant Garamond', Georgia, serif",
  body: "'Spectral', Georgia, 'Times New Roman', serif",
} as const;

export type ColorMode = 'light' | 'dark';

interface ColorSet {
  pageBg: string;
  surface: string;
  surfaceAlt: string;
  surfaceInset: string;
  chip: string;
  border: string;
  borderStrong: string;
  sidebar: string;
  sidebarText: string;
  ink: string;
  inkSoft: string;
  inkMuted: string;
  inkSubtle: string;
  placeholder: string;
  crimson: string;
  crimsonHover: string;
  crimsonActive: string;
  bronze: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  shadow: string;
  scrim: string;
}

export const colorSets: Record<ColorMode, ColorSet> = {
  light: {
    pageBg: '#EEE5CC',
    surface: '#FAF3E0',
    surfaceAlt: '#F3EAD2',
    surfaceInset: '#E7DFC4',
    chip: '#E8DFC2',
    border: '#DDD0AE',
    borderStrong: '#CDBE96',
    sidebar: '#3A2A20',
    sidebarText: '#D4C3A3',
    ink: '#2B1F17',
    inkSoft: '#5E4E3C',
    inkMuted: '#6B5A48',
    inkSubtle: '#8A7A66',
    placeholder: '#9B8C76',
    crimson: '#722B2B',
    crimsonHover: '#8A3535',
    crimsonActive: '#5A2020',
    bronze: '#8B5E2B',
    success: '#3F7D4A',
    warning: '#B7791F',
    error: '#A33A2E',
    info: '#3E6A8A',
    shadow: '#462D14',
    scrim: '#2B1F17',
  },
  dark: {
    pageBg: '#17120E',
    surface: '#231B15',
    surfaceAlt: '#2B221A',
    surfaceInset: '#1D1611',
    chip: '#33291F',
    border: '#3F3226',
    borderStrong: '#544535',
    sidebar: '#100C09',
    sidebarText: '#D4C3A3',
    ink: '#EFE6CC',
    inkSoft: '#CBBD9E',
    inkMuted: '#B5A78C',
    inkSubtle: '#8E8068',
    placeholder: '#7A6C58',
    crimson: '#B04842',
    crimsonHover: '#C25A53',
    crimsonActive: '#983C37',
    bronze: '#C8934F',
    success: '#6DB07A',
    warning: '#D9A441',
    error: '#E0786C',
    info: '#6FA3C6',
    shadow: '#000000',
    scrim: '#0A0705',
  },
};

// Colors exposed as CSS variables; `rgb: true` also emits `--color-<name>-rgb` for alpha use.
const cssVarDefs: { key: keyof ColorSet; name: string; rgb?: boolean }[] = [
  { key: 'pageBg', name: 'page', rgb: true },
  { key: 'surface', name: 'surface', rgb: true },
  { key: 'surfaceAlt', name: 'surface-alt' },
  { key: 'surfaceInset', name: 'surface-inset' },
  { key: 'chip', name: 'chip' },
  { key: 'border', name: 'border' },
  { key: 'borderStrong', name: 'border-strong' },
  { key: 'sidebar', name: 'sidebar' },
  { key: 'sidebarText', name: 'sidebar-text' },
  { key: 'ink', name: 'ink', rgb: true },
  { key: 'inkSoft', name: 'ink-soft' },
  { key: 'inkMuted', name: 'ink-muted' },
  { key: 'inkSubtle', name: 'ink-subtle' },
  { key: 'crimson', name: 'crimson', rgb: true },
  { key: 'crimsonHover', name: 'crimson-hover' },
  { key: 'crimsonActive', name: 'crimson-active' },
  { key: 'bronze', name: 'bronze', rgb: true },
  { key: 'success', name: 'success' },
  { key: 'warning', name: 'warning' },
  { key: 'error', name: 'error', rgb: true },
  { key: 'info', name: 'info' },
  { key: 'shadow', name: 'shadow', rgb: true },
  { key: 'scrim', name: 'scrim', rgb: true },
];

const hexToRgbChannels = (hex: string): string => {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
};

// Palette entries resolve to CSS variables so inline styles follow the active mode.
export const palette = {
  pageBg: 'var(--color-page)',
  surface: 'var(--color-surface)',
  surfaceInset: 'var(--color-surface-inset)',
  chip: 'var(--color-chip)',
  border: 'var(--color-border)',
  borderStrong: 'var(--color-border-strong)',
  sidebar: 'var(--color-sidebar)',
  sidebarText: 'var(--color-sidebar-text)',
  ink: 'var(--color-ink)',
  inkMuted: 'var(--color-ink-muted)',
  inkSubtle: 'var(--color-ink-subtle)',
  crimson: 'var(--color-crimson)',
  crimsonHover: 'var(--color-crimson-hover)',
  crimsonActive: 'var(--color-crimson-active)',
  bronze: 'var(--color-bronze)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)',
  info: 'var(--color-info)',
} as const;

export const applyColorMode = (mode: ColorMode): void => {
  const root = document.documentElement;
  const colors = colorSets[mode];

  cssVarDefs.forEach(({ key, name, rgb }) => {
    root.style.setProperty(`--color-${name}`, colors[key]);
    if (rgb) root.style.setProperty(`--color-${name}-rgb`, hexToRgbChannels(colors[key]));
  });

  root.dataset.theme = mode;
  root.style.colorScheme = mode;
};

export const getTheme = (mode: ColorMode): ThemeConfig => {
  const c = colorSets[mode];
  const isDark = mode === 'dark';

  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: c.crimson,
      colorInfo: c.info,
      colorSuccess: c.success,
      colorWarning: c.warning,
      colorError: c.error,
      colorTextBase: c.ink,
      colorTextSecondary: c.inkMuted,
      colorTextTertiary: c.inkSubtle,
      colorTextPlaceholder: c.placeholder,
      colorBgBase: c.pageBg,
      colorBgContainer: c.surface,
      colorBgElevated: c.surface,
      colorBgLayout: c.pageBg,
      colorBorder: c.borderStrong,
      colorBorderSecondary: c.border,
      fontFamily: fonts.body,
      fontSize: 15,
      borderRadius: 12,
      boxShadow: `0 8px 28px rgba(${hexToRgbChannels(c.shadow)}, ${isDark ? 0.45 : 0.12})`,
    },
    components: {
      Button: {
        colorPrimary: c.crimson,
        colorPrimaryHover: c.crimsonHover,
        colorPrimaryActive: c.crimsonActive,
        primaryShadow: 'none',
        defaultShadow: 'none',
        borderRadius: 10,
        controlHeight: 40,
        fontWeight: 600,
      },
      Input: {
        colorBgContainer: c.surface,
        colorBorder: c.borderStrong,
        activeBorderColor: c.crimson,
        hoverBorderColor: c.bronze,
        controlHeight: 44,
        borderRadius: 10,
      },
      Select: {
        colorBgContainer: c.surface,
        controlHeight: 44,
        borderRadius: 10,
        optionSelectedBg: c.chip,
      },
      Card: {
        colorBgContainer: c.surface,
        colorBorderSecondary: c.border,
        borderRadiusLG: 18,
      },
      Modal: {
        contentBg: c.surface,
        headerBg: c.surface,
        borderRadiusLG: 20,
      },
      Tabs: {
        itemColor: c.inkMuted,
        itemSelectedColor: c.crimson,
        itemHoverColor: c.crimson,
        inkBarColor: c.crimson,
        titleFontSize: 16,
      },
      Tag: {
        defaultBg: c.chip,
        defaultColor: c.inkMuted,
      },
      Typography: {
        colorText: c.ink,
        colorTextHeading: c.ink,
        titleMarginBottom: 0,
      },
      Skeleton: {
        gradientFromColor: isDark ? '#2B221A' : '#E6DBBA',
        gradientToColor: isDark ? '#3A2F23' : '#D6C7A0',
      },
      Tree: {
        nodeSelectedBg: c.chip,
        nodeHoverBg: `rgba(${hexToRgbChannels(c.bronze)}, 0.08)`,
        colorBgContainer: 'transparent',
      },
      Dropdown: {
        colorBgElevated: c.surface,
      },
      Menu: {
        darkItemBg: 'transparent',
        darkItemColor: c.sidebarText,
        darkItemSelectedBg: isDark ? '#4A382B' : c.pageBg,
        darkItemSelectedColor: isDark ? '#F4EBD3' : c.ink,
        darkItemHoverBg: 'rgba(238, 229, 204, 0.08)',
        darkItemHoverColor: '#F4EBD3',
        itemBorderRadius: 999,
        itemHeight: 46,
      },
    },
  };
};

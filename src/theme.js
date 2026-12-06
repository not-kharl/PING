import AsyncStorage from '@react-native-async-storage/async-storage';
import { colorScheme } from 'nativewind';
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform, useColorScheme } from 'react-native';

// Light palette (Gold / Warm Orange theme)
export const colors = {
  black: '#141210',
  navyDark: '#1c1814',
  navy: '#2c2218',
  orange: '#ea580c',
  orangeSoft: '#f59e0b',
  bgLight: '#fffbf5',
  gray: '#efe6d8',
  white: '#ffffff',
  text: '#2c2218',
  muted: '#8c7d6b',
};

// Colors for places that set a color inline (headers, tab bar, page backgrounds)
const UI = {
  light: {
    bg: '#fffbf5',
    surface: '#ffffff',
    text: '#2c2218',
    bar: '#141210',
    header: '#2c2218',
  },
  dark: {
    bg: '#141210',
    surface: '#1f1b16',
    text: '#f5efe6',
    bar: '#0d0c0a',
    header: '#2a2118',
  },
};

// Dark replacements for the light colors used in StyleSheets
const BG = {
  '#ffffff': '#1f1b16', // cards
  '#f4f4f4': '#141210', // page / inset areas
  '#fffbf5': '#141210',
  '#e6e6e6': '#332b22', // bars, chips
  '#efe6d8': '#332b22',
  '#1c2b3d': '#2a2118', // buttons, heroes, avatars
  '#2c2218': '#2a2118',
  '#14202e': '#110f0d', // canvas, panes
  '#0f0f10': '#0d0c0a', // nav bar, footer
  '#0f1925': '#0c0a09',
  '#e8f6ee': '#1b3a2b', // "correct" green tint
  '#fdecea': '#3d2327', // "wrong" red tint
  '#0a0f14': '#f5efe6', // terminal turns light in dark mode
};
const FG = {
  '#1c2b3d': '#f5efe6', // text
  '#2c2218': '#f5efe6',
  '#c62828': '#ff8a80', // errors
  '#2e9b57': '#4cc27f', // success green
  '#7cfc9a': '#1a6b3c', // terminal text on the light terminal
  '#fdfdfd': '#141210', // terminal input text
};
const BORDER = {
  '#e6e6e6': '#332b22',
  '#efe6d8': '#332b22',
};
let currentMode = 'light';

function adapt(style) {
  if (!style || typeof style !== 'object') return style;
  const out = { ...style };
  Object.keys(out).forEach((key) => {
    const v = out[key];
    if (typeof v !== 'string') return;
    const low = v.toLowerCase();
    let map = null;
    if (key === 'backgroundColor') map = BG;
    else if (key === 'color') map = FG;
    else if (/^border.*Color$/.test(key)) map = BORDER;
    if (map && map[low]) out[key] = map[low];
  });
  return out;
}

// Use instead of StyleSheet.create: same styles, recolored in dark mode
export function themedStyles(styles) {
  const darkCache = {};
  return new Proxy(styles, {
    get(target, key) {
      if (typeof key !== 'string' || currentMode === 'light') return target[key];
      if (!(key in darkCache)) darkCache[key] = adapt(target[key]);
      return darkCache[key];
    },
  });
}

const THEME_KEY = 'ping.theme';

const ThemeContext = createContext({
  mode: 'light', // what is actually shown: 'light' | 'dark'
  pref: 'system', // what the user picked: 'system' | 'light' | 'dark'
  dark: false,
  setPref: () => {},
  toggle: () => {},
  ui: UI.light,
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }) {
  const system = useColorScheme(); // 'light' | 'dark' | null
  const [pref, setPrefState] = useState('system');
  const mode = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  currentMode = mode; // set before children render so legacy styles use it

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((v) => {
        if (v === 'dark' || v === 'light' || v === 'system') setPrefState(v);
      })
      .catch(() => {});
  }, []);

  // One source of truth: NativeWind's dark: classes follow the same mode
  useEffect(() => {
    colorScheme.set(mode);
  }, [mode]);

  // Keep the page behind the app the same color on the web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = UI[mode].bg;
      document.body.style.backgroundColor = UI[mode].bg;
    }
  }, [mode]);

  const setPref = useCallback((next) => {
    setPrefState(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  }, []);

  const toggle = useCallback(() => setPref(mode === 'dark' ? 'light' : 'dark'), [mode, setPref]);

  const value = useMemo(
    () => ({ mode, pref, dark: mode === 'dark', setPref, toggle, ui: UI[mode] }),
    [mode, pref, setPref, toggle]
  );

  return createElement(ThemeContext.Provider, { value }, children);
}

export const THEME_PRESETS = [
    {
        id: 'tempt-red',
        name: 'Tempt Red',
        subtitle: 'Logo Red & Gold',
        config: {
            presetId: 'tempt-red',
            mode: 'light',
            primaryColor: '#C8282B',
            bgBase: '#f7f0ee',
            bgSurface: '#ffffff',
            textPrimary: '#1a1a1a',
        },
    },
    {
        id: 'lime-mono',
        name: 'Lime Mono',
        subtitle: 'Apple Grey & #32CD32',
        config: {
            presetId: 'lime-mono',
            mode: 'light',
            primaryColor: '#32CD32',
            bgBase: '#f5f5f7',
            bgSurface: '#ffffff',
            textPrimary: '#111113',
        },
    },
    {
        id: 'classic-light',
        name: 'Classic Mono',
        subtitle: 'Crisp White & Black',
        config: {
            presetId: 'classic-light',
            mode: 'light',
            primaryColor: '#18181b',
            bgBase: '#e8ebef',
            bgSurface: '#ffffff',
            textPrimary: '#111113',
        },
    },
    {
        id: 'warm-cafe',
        name: 'Warm Espresso',
        subtitle: 'Cream & Coffee Roast',
        config: {
            presetId: 'warm-cafe',
            mode: 'light',
            primaryColor: '#7c2d12',
            bgBase: '#ede7dd',
            bgSurface: '#ffffff',
            textPrimary: '#1c1917',
        },
    },
    {
        id: 'slate-dark',
        name: 'Midnight Slate',
        subtitle: 'Clean Dark Counter',
        config: {
            presetId: 'slate-dark',
            mode: 'dark',
            primaryColor: '#e4e4e7',
            bgBase: '#0e1015',
            bgSurface: '#161922',
            textPrimary: '#f4f4f5',
        },
    },
    {
        id: 'matcha-sage',
        name: 'Matcha Sage',
        subtitle: 'Fresh Sage & Green',
        config: {
            presetId: 'matcha-sage',
            mode: 'light',
            primaryColor: '#15803d',
            bgBase: '#e8f1eb',
            bgSurface: '#ffffff',
            textPrimary: '#0f1f14',
        },
    },
    {
        id: 'obsidian-gold',
        name: 'Obsidian Gold',
        subtitle: 'Dark Espresso & Amber',
        config: {
            presetId: 'obsidian-gold',
            mode: 'dark',
            primaryColor: '#f59e0b',
            bgBase: '#11100e',
            bgSurface: '#1b1815',
            textPrimary: '#fafaf9',
        },
    },
];
export const DEFAULT_THEME = THEME_PRESETS[0].config;
function parseHex(hex) {
    const clean = hex.replace('#', '').trim();
    const full = clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean.padEnd(6, '0').slice(0, 6);
    const num = Number.parseInt(full, 16);
    if (Number.isNaN(num))
        return [24, 24, 27];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}
function mixHex(hexA, hexB, weightB) {
    const [r1, g1, b1] = parseHex(hexA);
    const [r2, g2, b2] = parseHex(hexB);
    const w = Math.max(0, Math.min(1, weightB));
    const r = Math.round(r1 * (1 - w) + r2 * w);
    const g = Math.round(g1 * (1 - w) + g2 * w);
    const b = Math.round(b1 * (1 - w) + b2 * w);
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/** Choose crisp black or crisp white foreground text based on YIQ perceived luminance. */
export function getContrastText(bgHex) {
    const [r, g, b] = parseHex(bgHex);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 135 ? '#111113' : '#ffffff';
}
export function resolveThemeConfig(theme) {
    if (theme?.presetId && theme.presetId !== 'custom') {
        const preset = THEME_PRESETS.find((p) => p.id === theme.presetId);
        if (preset)
            return preset.config;
    }
    return {
        ...DEFAULT_THEME,
        ...theme,
    };
}
export function deriveThemeCssVars(config) {
    const isDark = config.mode === 'dark';
    const contrastTarget = isDark ? '#ffffff' : '#000000';
    const accentText = getContrastText(config.primaryColor);
    const accentHover = mixHex(config.primaryColor, accentText === '#ffffff' ? '#ffffff' : '#000000', 0.14);
    const bgElevated = isDark
        ? mixHex(config.bgSurface, '#ffffff', 0.05)
        : mixHex(config.bgBase, config.bgSurface, 0.25);
    const bgHover = isDark
        ? mixHex(config.bgSurface, '#ffffff', 0.11)
        : mixHex(config.bgBase, contrastTarget, 0.06);
    const borderColor = isDark
        ? mixHex(config.bgSurface, '#ffffff', 0.14)
        : mixHex(config.bgBase, contrastTarget, 0.14);
    const borderStrong = isDark
        ? mixHex(config.bgSurface, '#ffffff', 0.24)
        : mixHex(config.bgBase, contrastTarget, 0.24);
    const textSecondary = mixHex(config.textPrimary, config.bgSurface, 0.28);
    const textMuted = mixHex(config.textPrimary, config.bgSurface, 0.48);
    return {
        '--bg-base': config.bgBase,
        '--bg-surface': config.bgSurface,
        '--bg-elevated': bgElevated,
        '--bg-hover': bgHover,
        '--border-color': borderColor,
        '--border-strong': borderStrong,
        '--text-primary': config.textPrimary,
        '--text-secondary': textSecondary,
        '--text-muted': textMuted,
        '--accent': config.primaryColor,
        '--accent-hover': accentHover,
        '--accent-text': accentText,
    };
}

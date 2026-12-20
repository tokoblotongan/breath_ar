import { MOODS, type Mood } from './cloudCrown';
import id from './locales/id.json';
import { SMOKE_THEMES } from './techniques';
import type { VisualStyle } from './useFaceTracking';

interface Props {
  smokeStyle: VisualStyle;
  onSmokeStyleChange: (s: VisualStyle) => void;
  smokeTheme: string;
  onSmokeThemeChange: (id: string) => void;
  mood: Mood;
  onMoodChange: (id: Mood) => void;
}

const t = id.style;

interface ThemeOption {
  id: string;
  label: string;
  colors: string[];
  isWhite?: boolean;
}

function rgbCss(rgb: [number, number, number]): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

function smokeOptions(): ThemeOption[] {
  const labelMap: Record<string, string> = {
    white: t.white,
    putih: t.white,
    blue: t.blue,
    biru: t.blue,
    gold: t.gold,
    emas: t.gold,
    aurora: t.aurora,
  };
  return SMOKE_THEMES.map((tm) => {
    const key = tm.id.toLowerCase();
    return {
      id: tm.id,
      label: labelMap[key] ?? tm.name,
      colors: tm.colors,
      isWhite: key === 'white' || key === 'putih',
    };
  });
}

function moodOptions(): ThemeOption[] {
  const keys = Object.keys(MOODS) as Mood[];
  return keys.map((key) => {
    const m = MOODS[key];
    return {
      id: key,
      label: t.mood[key] ?? key,
      colors: [rgbCss(m.aura), rgbCss(m.shade)],
    };
  });
}

function gradientFor(colors: string[]): string {
  if (colors.length <= 1) return colors[0] ?? '#FFFFFF';
  return `linear-gradient(135deg, ${colors.join(', ')})`;
}

export default function StyleColorPanel({
  smokeStyle,
  onSmokeStyleChange,
  smokeTheme,
  onSmokeThemeChange,
  mood,
  onMoodChange,
}: Props) {
  const isSmoke = smokeStyle === 'asap';
  const options = isSmoke ? smokeOptions() : moodOptions();
  const activeId = isSmoke ? smokeTheme : mood;
  const active = options.find((o) => o.id === activeId) ?? options[0];
  const activeName = active?.label ?? '';

  return (
    <section className="stylePanel">
      {/* Baris 1: Gaya */}
      <div className="styleRow">
        <span className="styleLabel">{t.label}</span>
        <div className="segmented" role="radiogroup" aria-label={t.label}>
          <button
            type="button"
            role="radio"
            aria-checked={smokeStyle === 'asap'}
            className={'seg-btn' + (smokeStyle === 'asap' ? ' seg-active' : '')}
            onClick={() => onSmokeStyleChange('asap')}
          >
            {t.smoke}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={smokeStyle === 'awan'}
            className={'seg-btn' + (smokeStyle === 'awan' ? ' seg-active' : '')}
            onClick={() => onSmokeStyleChange('awan')}
          >
            {t.cloud}
          </button>
        </div>
      </div>

      {/* Baris 2: Warna */}
      <div className="styleRow">
        <span className="styleLabel">
          {t.color}: {activeName}
        </span>
        <div className="swatches" role="radiogroup" aria-label={t.color}>
          {options.map((o) => {
            const isActive = o.id === activeId;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                aria-label={o.label}
                className={'swatch-btn' + (isActive ? ' swatch-active' : '')}
                onClick={() => {
                  if (isSmoke) onSmokeThemeChange(o.id);
                  else onMoodChange(o.id as Mood);
                }}
              >
                <span
                  className={'swatch-dot' + (o.isWhite ? ' swatch-white' : '')}
                  style={{ background: gradientFor(o.colors) }}
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

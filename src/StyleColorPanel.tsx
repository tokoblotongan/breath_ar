import { MOODS, type Mood } from './cloudCrown';
import { t } from './locales';
import { SMOKE_THEMES } from './techniques';
import type { SmokeFlow, VisualStyle } from './useFaceTracking';

export type SmokeFx = 'standar' | 'halus';

interface Props {
  smokeStyle: VisualStyle;
  onSmokeStyleChange: (s: VisualStyle) => void;
  smokeTheme: string;
  onSmokeThemeChange: (id: string) => void;
  mood: Mood;
  onMoodChange: (id: Mood) => void;
  smokeFx: SmokeFx;
  onSmokeFxChange: (fx: SmokeFx) => void;
  /** Uji banding alur asap; baris hanya tampil bila onSmokeFlowChange diberikan. */
  smokeFlow?: SmokeFlow;
  onSmokeFlowChange?: (f: SmokeFlow) => void;
}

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
    white: t('style.white'),
    putih: t('style.white'),
    blue: t('style.blue'),
    biru: t('style.blue'),
    gold: t('style.gold'),
    emas: t('style.gold'),
    aurora: t('style.aurora'),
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
  const labelMap: Record<Mood, string> = {
    cerah: t('style.mood.cerah'),
    ungu: t('style.mood.ungu'),
    biru: t('style.mood.biru'),
  };
  return (Object.keys(MOODS) as Mood[]).map((key) => {
    const m = MOODS[key];
    return {
      id: key,
      label: labelMap[key] ?? key,
      colors: [rgbCss(m.aura), rgbCss(m.shade)],
    };
  });
}

function gradientFor(colors: string[]): string {
  if (colors.length === 1) return colors[0];
  if (colors.length === 2) return `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`;
  return `linear-gradient(135deg, ${colors[0]}, ${colors[1]}, ${colors[2]})`;
}

export default function StyleColorPanel({
  smokeStyle,
  onSmokeStyleChange,
  smokeTheme,
  onSmokeThemeChange,
  mood,
  onMoodChange,
  smokeFx,
  onSmokeFxChange,
  smokeFlow,
  onSmokeFlowChange,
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
        <span className="styleLabel">{t('style.label')}</span>
        <div className="segmented" role="radiogroup" aria-label={t('style.label')}>
          <button
            type="button"
            role="radio"
            aria-checked={smokeStyle === 'asap'}
            className={'seg-btn' + (smokeStyle === 'asap' ? ' seg-active' : '')}
            onClick={() => onSmokeStyleChange('asap')}
          >
            {t('style.smoke')}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={smokeStyle === 'awan'}
            className={'seg-btn' + (smokeStyle === 'awan' ? ' seg-active' : '')}
            onClick={() => onSmokeStyleChange('awan')}
          >
            {t('style.cloud')}
          </button>
        </div>
      </div>

      {/* Baris Tekstur: hanya saat gaya Asap */}
      {isSmoke && (
        <div className="styleRow">
          <span className="styleLabel">{t('style.texture')}</span>
          <div className="segmented" role="radiogroup" aria-label={t('style.texture')}>
            <button
              type="button"
              role="radio"
              aria-checked={smokeFx === 'standar'}
              className={'seg-btn' + (smokeFx === 'standar' ? ' seg-active' : '')}
              onClick={() => onSmokeFxChange('standar')}
            >
              {t('style.textureStd')}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={smokeFx === 'halus'}
              className={'seg-btn' + (smokeFx === 'halus' ? ' seg-active' : '')}
              onClick={() => onSmokeFxChange('halus')}
            >
              {t('style.textureSoft')}
            </button>
          </div>
        </div>
      )}

      {isSmoke && onSmokeFlowChange && (
        <div className="styleRow">
          <span className="styleLabel">{t('style.flow')}</span>
          <div className="segmented" role="radiogroup" aria-label={t('style.flow')}>
            {(
              [
                ['siklus', t('style.flowA')],
                ['slide', t('style.flowB')],
                ['dada', t('style.flowC')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={smokeFlow === id}
                className={'seg-btn' + (smokeFlow === id ? ' seg-active' : '')}
                onClick={() => onSmokeFlowChange(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Baris 2: Warna */}
      <div className="styleRow">
        <span className="styleLabel">
          {t('style.color')}: {activeName}
        </span>
        <div className="swatches" role="radiogroup" aria-label={t('style.color')}>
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

import { sfx } from '../audio/sfx';
import { LANGS, setLang, t } from '../i18n/lang';
import { useLang } from '../i18n/useLang';
import '../styles/lang.css';

/** EN / TR toggle. The choice is kept in localStorage. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const lang = useLang();
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label={t('Language')}>
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          className={`lang-btn pixel ${lang === l.id ? 'active' : ''}`}
          aria-pressed={lang === l.id}
          title={l.label}
          onPointerEnter={() => sfx.hover()}
          onClick={() => {
            if (l.id === lang) return;
            sfx.click();
            setLang(l.id);
          }}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}

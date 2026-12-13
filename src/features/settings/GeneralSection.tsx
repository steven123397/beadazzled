import type { ReactNode } from 'react';

import { LANGUAGES, type Language } from '@/lib/i18n';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { THEMES, type Theme } from '@/lib/theme/theme';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { usePreferenceWriteError } from '@/app/shell/PreferencesBridge';
import { PopoverSelect } from '@/components/ui/popover-select';

import { LANGUAGE_LABELS, THEME_LABELS } from './labels';
import { SettingsSection } from './SettingsSection';

/**
 * Language and theme apply immediately; the registry write follows through
 * PreferencesBridge, so a failed save does not roll the screen back.
 */
export function GeneralSection() {
  const { t, language, setLanguage } = useI18n();
  const { preference, setPreference } = useTheme();
  const saveError = usePreferenceWriteError();

  return (
    <SettingsSection id="settings-general" title={t('settings.general')}>
      <div className="divide-y divide-border border-y border-border">
        <Field label={t('settings.language')} description={t('settings.language.description')}>
          <PopoverSelect
            label={t('settings.language')}
            value={language}
            options={LANGUAGES.map((value) => ({
              value,
              label: t(LANGUAGE_LABELS[value]),
            }))}
            onChange={(next) => setLanguage(next as Language)}
            size="md"
            className="w-full"
            triggerClassName="w-full justify-between"
            panelClassName="w-full"
          />
        </Field>
        <Field label={t('settings.theme')} description={t('settings.theme.description')}>
          <PopoverSelect
            label={t('settings.theme')}
            value={preference}
            options={THEMES.map((value) => ({
              value,
              label: t(THEME_LABELS[value]),
            }))}
            onChange={(next) => setPreference(next as Theme)}
            size="md"
            className="w-full"
            triggerClassName="w-full justify-between"
            panelClassName="w-full"
          />
        </Field>
      </div>
      {saveError === null ? null : (
        <p role="alert" className="text-xs text-destructive">
          {t('settings.saveFailed', { error: saveError })}
        </p>
      )}
    </SettingsSection>
  );
}

function Field({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(9rem,36%)] items-center gap-5 py-4">
      <div>
        <p className="text-base font-medium">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

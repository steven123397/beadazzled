import { DialogSurface } from '@/components/ui/modal';
import { useI18n } from '@/lib/i18n/I18nProvider';

import styles from './HelpPanel.module.css';
import { formatKeys } from './resolve';
import type { Shortcut, ShortcutGroup } from './types';

const GROUP_ORDER: ShortcutGroup[] = ['General', 'Navigation', 'Views', 'Data', 'Help'];

export function HelpPanel({
  shortcuts,
  onClose,
}: {
  shortcuts: readonly Shortcut[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const groups = GROUP_ORDER.map((group) => ({
    group,
    items: shortcuts.filter((shortcut) => shortcut.group === group),
  })).filter(({ items }) => items.length > 0);

  return (
    <DialogSurface aria-label={t('keyboard.title')} className={styles.overlay}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <h1 className={styles.title}>{t('keyboard.title')}</h1>
          <button type="button" onClick={onClose} className={styles.closeButton}>
            {t('keyboard.close')}
          </button>
        </div>
        {groups.map(({ group, items }) => (
          <section key={group} className={styles.section}>
            <h2 className={styles.groupHeading}>{t(`keyboard.group.${group}`)}</h2>
            <dl className={styles.list}>
              {items.map((shortcut) => (
                <div key={shortcut.id} className={styles.row}>
                  <dt className={styles.action}>{t(shortcut.labelKey)}</dt>
                  <dd className={styles.kbd}>{formatKeys(shortcut.keys)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </DialogSurface>
  );
}

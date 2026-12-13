import { Command } from 'cmdk';
import { Search } from 'lucide-react';
import { useState } from 'react';

import { DialogSurface } from '@/components/ui/modal';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { MessageKey } from '@/lib/i18n';

import { GROUP_ORDER, rankCommands, type CommandItem } from './commands';
import styles from './CommandPalette.module.css';

const RESULT_LIMIT = 50;

export function CommandPalette({
  commands,
  onClose,
}: {
  commands: readonly CommandItem[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const results = rankCommands(commands, query, RESULT_LIMIT);

  return (
    <DialogSurface
      aria-label={t('palette.title')}
      className={styles.overlay}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <Command shouldFilter={false} loop label={t('palette.placeholder')} className={styles.panel}>
        <div className={styles.searchRow}>
          <Search size={16} aria-hidden="true" className={styles.searchIcon} />
          <Command.Input
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder={t('palette.placeholder')}
            className={styles.input}
          />
        </div>
        <Command.List className={`${styles.list} thin-scrollbar`}>
          <Command.Empty className={styles.empty}>{t('palette.empty')}</Command.Empty>
          {GROUP_ORDER.map((group) => {
            const items = results.filter((command) => command.group === group);
            if (items.length === 0) {
              return null;
            }
            return (
              <Command.Group
                key={group}
                heading={t(`palette.group.${group}` as MessageKey)}
                className={styles.group}
              >
                {items.map((command) => (
                  <Command.Item
                    key={command.id}
                    value={command.id}
                    onSelect={() => {
                      command.run();
                      onClose();
                    }}
                    className={styles.item}
                  >
                    <span className={styles.itemTitle}>{command.title}</span>
                    {command.subtitle === undefined ? null : (
                      <span className={styles.subtitleChip}>{command.subtitle}</span>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            );
          })}
        </Command.List>
        <div className={styles.footer}>
          <span className={styles.hint}>
            <kbd className={styles.kbd}>↑↓</kbd>
            {t('palette.move')}
          </span>
          <span className={styles.hint}>
            <kbd className={styles.kbd}>↵</kbd>
            {t('palette.run')}
          </span>
          <span className={styles.hint}>
            <kbd className={styles.kbd}>Esc</kbd>
            {t('keyboard.close')}
          </span>
        </div>
      </Command>
    </DialogSurface>
  );
}

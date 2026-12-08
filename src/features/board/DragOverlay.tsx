import { DragOverlay } from '@dnd-kit/core';

import styles from './Board.module.css';
import type { BoardCard } from './columns';
import { CardBody } from './Card';

/**
 * Exactly one overlay is mounted per drag; it is a presentational copy of the
 * card, so the source column is never re-sorted or re-measured while dragging.
 */
export function BoardDragOverlay({ card }: { card: BoardCard | null }) {
  return (
    <DragOverlay dropAnimation={null}>
      {card === null ? null : (
        <div
          data-testid="board-drag-overlay"
          className={`flex w-72 rotate-2 scale-[1.02] flex-col text-xs opacity-95 ${styles.overlayCard}`}
          style={{ height: 'var(--card-height)' }}
        >
          <CardBody card={card} />
        </div>
      )}
    </DragOverlay>
  );
}

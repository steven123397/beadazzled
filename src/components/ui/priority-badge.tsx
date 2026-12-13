import { Badge, type BadgeVariant } from './badge';

const tones: readonly BadgeVariant[] = ['danger', 'warning', 'accent', 'neutral', 'outline'];

/** Keep unknown bd priorities legible without assigning them an urgency. */
export function PriorityBadge({ priority }: { priority: number }) {
  return (
    <Badge pill variant={tones[priority] ?? 'neutral'}>
      P{priority}
    </Badge>
  );
}

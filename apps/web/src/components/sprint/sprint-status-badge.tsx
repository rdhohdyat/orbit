import type { SprintStatus } from '@orbit/contracts';
import { Badge } from '@/components/ui/badge';
import { SPRINT_STATUS_LABELS } from '@/lib/labels';

export function SprintStatusBadge({ status }: { status: SprintStatus }) {
  return (
    <Badge variant={status === 'active' ? 'default' : 'secondary'}>
      {SPRINT_STATUS_LABELS[status]}
    </Badge>
  );
}

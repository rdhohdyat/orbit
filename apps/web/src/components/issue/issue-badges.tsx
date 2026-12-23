import type { IssuePriority, IssueStatus, IssueType } from '@orbit/contracts';
import {
  Boxes,
  Bug,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleEllipsis,
  Inbox,
  SignalHigh,
  SignalLow,
  SignalMedium,
  SquareCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ISSUE_PRIORITY_LABELS, ISSUE_STATUS_LABELS, ISSUE_TYPE_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';

interface IconStyle {
  icon: LucideIcon;
  className: string;
}

const TYPE_ICONS: Record<IssueType, IconStyle> = {
  feature: { icon: Boxes, className: 'text-primary' },
  bug: { icon: Bug, className: 'text-destructive' },
  task: { icon: SquareCheck, className: 'text-blue-600' },
};

const STATUS_ICONS: Record<IssueStatus, IconStyle> = {
  backlog: { icon: Inbox, className: 'text-muted-foreground' },
  todo: { icon: CircleDashed, className: 'text-muted-foreground' },
  in_progress: { icon: CircleDot, className: 'text-amber-600' },
  review: { icon: CircleEllipsis, className: 'text-primary' },
  done: { icon: CircleCheck, className: 'text-success' },
};

const PRIORITY_ICONS: Record<IssuePriority, IconStyle> = {
  low: { icon: SignalLow, className: 'text-muted-foreground' },
  medium: { icon: SignalMedium, className: 'text-amber-700' },
  high: { icon: SignalHigh, className: 'text-orange-600' },
  urgent: { icon: CircleAlert, className: 'text-destructive' },
};

interface BadgeProps {
  /** Menyembunyikan teks dari layar, tetapi tetap dibacakan pembaca layar. */
  iconOnly?: boolean;
}

export function TypeBadge({ type, iconOnly }: BadgeProps & { type: IssueType }) {
  return <IconLabel {...TYPE_ICONS[type]} label={ISSUE_TYPE_LABELS[type]} iconOnly={iconOnly} />;
}

export function StatusBadge({ status, iconOnly }: BadgeProps & { status: IssueStatus }) {
  return (
    <IconLabel {...STATUS_ICONS[status]} label={ISSUE_STATUS_LABELS[status]} iconOnly={iconOnly} />
  );
}

export function PriorityBadge({ priority, iconOnly }: BadgeProps & { priority: IssuePriority }) {
  return (
    <IconLabel
      {...PRIORITY_ICONS[priority]}
      label={ISSUE_PRIORITY_LABELS[priority]}
      iconOnly={iconOnly}
    />
  );
}

function IconLabel({
  icon: Icon,
  className,
  label,
  iconOnly = false,
}: IconStyle & { label: string; iconOnly?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={iconOnly ? label : undefined}>
      <Icon aria-hidden className={cn('size-4 shrink-0', className)} />
      <span className={cn(iconOnly && 'sr-only')}>{label}</span>
    </span>
  );
}

const LABEL_COLORS = [
  'bg-violet-100 text-violet-800',
  'bg-sky-100 text-sky-800',
  'bg-emerald-100 text-emerald-800',
  'bg-pink-100 text-pink-800',
  'bg-amber-100 text-amber-900',
];

export function LabelBadge({ name }: { name: string }) {
  // Warna dihitung dari nama, jadi label yang sama selalu berwarna sama.
  const sum = [...name.toLowerCase()].reduce((total, char) => total + char.charCodeAt(0), 0);
  return (
    <span
      className={cn(
        'rounded-md px-1.5 py-0.5 text-xs font-medium',
        LABEL_COLORS[sum % LABEL_COLORS.length],
      )}
    >
      {name}
    </span>
  );
}

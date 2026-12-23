import type { Member } from '@orbit/contracts';
import type { ReactNode } from 'react';
import { Initials } from '@/components/initials';
import { Badge } from '@/components/ui/badge';
import { ROLE_LABELS } from '@/lib/labels';

interface MemberListProps {
  members: Member[];
  renderAction?: (member: Member) => ReactNode;
}

export function MemberList({ members, renderAction }: MemberListProps) {
  return (
    <ul className="divide-y rounded-xl border">
      {members.map((member) => (
        <li key={member.userId} className="flex items-center gap-3 px-4 py-3">
          <Initials name={member.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{member.name}</p>
            <p className="truncate text-sm text-muted-foreground">{member.email}</p>
          </div>
          <Badge variant="secondary">{ROLE_LABELS[member.role]}</Badge>
          {renderAction?.(member)}
        </li>
      ))}
    </ul>
  );
}

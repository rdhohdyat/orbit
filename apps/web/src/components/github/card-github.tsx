'use client';

import type { IssueGithub } from '@orbit/contracts';
import { GitPullRequest } from 'lucide-react';
import { ChecksLabel } from '@/components/github/checks-label';
import { Badge } from '@/components/ui/badge';
import { useIssueGithub } from '@/lib/github';
import { PULL_REQUEST_STATE_LABELS } from '@/lib/labels';

/** Nomor PR, tahapnya, dan ringkasan checks di kartu papan. */
export function CardGithub({ issueId }: { issueId: string }) {
  const { data } = useIssueGithub();
  const github = data?.find((item) => item.issueId === issueId);
  if (!github) {
    return null;
  }

  const { key, state, checks } = github.pullRequest;
  const isActive = state === 'draft' || state === 'open';
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <GitPullRequest aria-hidden className="size-3.5" />
        <span className="sr-only">Pull request </span>#{key}
      </span>
      <Badge variant="secondary">{getStage(github)}</Badge>
      {isActive && checks !== 'none' && <ChecksLabel state={checks} />}
    </div>
  );
}

function getStage({ pullRequest: { state, reviewState }, signals }: IssueGithub): string {
  if (signals.includes('awaiting_qa')) {
    return 'Menunggu QA';
  }
  if (state !== 'open') {
    return PULL_REQUEST_STATE_LABELS[state];
  }
  if (reviewState === 'changes_requested') {
    return 'Revisi';
  }
  return reviewState === 'approved' ? 'Disetujui' : 'Review';
}

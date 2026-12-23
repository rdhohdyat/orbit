import { z } from 'zod';

/** Bagian pesan yang disimpan untuk worker. Sisanya langsung dibuang. */
export type WebhookPayload =
  | { type: 'push'; branch: string; commits: PushedCommit[] }
  | { type: 'pull_request'; number: number }
  | { type: 'installation' };

export interface PushedCommit {
  sha: string;
  /** Baris pertama pesan commit. */
  title: string;
  url: string;
  committedAt: string;
  /** false jika commit ini sudah pernah dikirim lewat branch lain. */
  isNew: boolean;
}

export interface WebhookActivity {
  action: string | null;
  installationId: number | null;
  repositoryId: number | null;
  /** null jika tidak ada yang perlu dikerjakan worker. */
  payload: WebhookPayload | null;
}

const BRANCH_PREFIX = 'refs/heads/';

const commonSchema = z.object({
  action: z.string().optional(),
  installation: z.object({ id: z.number() }).optional(),
  repository: z.object({ id: z.number() }).optional(),
});

const pushSchema = z.object({
  ref: z.string(),
  deleted: z.boolean(),
  commits: z.array(
    z.object({
      id: z.string(),
      message: z.string(),
      url: z.url(),
      timestamp: z.string(),
      distinct: z.boolean(),
    }),
  ),
});

const pullRequestSchema = z.object({ number: z.number() });

/** Event yang diminta dari GitHub. Event lain tidak disimpan. */
const KNOWN_EVENTS = new Set([
  'push',
  'pull_request',
  'pull_request_review',
  'check_run',
  'installation',
  'installation_repositories',
]);

/** Mengembalikan undefined untuk event yang tidak dikenal, misalnya `ping`. */
export function readWebhook(event: string, body: unknown): WebhookActivity | undefined {
  if (!KNOWN_EVENTS.has(event)) {
    return undefined;
  }
  const { action, installation, repository } = commonSchema.parse(body);
  return {
    action: action ?? null,
    installationId: installation?.id ?? null,
    repositoryId: repository?.id ?? null,
    payload: readPayload(event, body),
  };
}

function readPayload(event: string, body: unknown): WebhookPayload | null {
  switch (event) {
    case 'push':
      return readPush(body);
    case 'pull_request':
      return { type: 'pull_request', number: pullRequestSchema.parse(body).number };
    case 'installation':
    case 'installation_repositories':
      return { type: 'installation' };
    // Review dan checks baru dipakai saat otomatisasi Kanban dibuat.
    default:
      return null;
  }
}

function readPush(body: unknown): WebhookPayload | null {
  const { ref, deleted, commits } = pushSchema.parse(body);
  // Tag juga dikirim sebagai push. Branch yang dihapus tidak membawa hal baru.
  if (deleted || !ref.startsWith(BRANCH_PREFIX)) {
    return null;
  }
  return {
    type: 'push',
    branch: ref.slice(BRANCH_PREFIX.length),
    commits: commits.map((commit) => ({
      sha: commit.id,
      title: commit.message.split('\n', 1)[0] ?? '',
      url: commit.url,
      committedAt: commit.timestamp,
      isNew: commit.distinct,
    })),
  };
}

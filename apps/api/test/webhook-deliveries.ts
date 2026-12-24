import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { WEBHOOK_SECRET } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import type { FakeGithub } from './fake-github.js';

type FakeRepository = ReturnType<FakeGithub['addRepository']>;

export interface Delivery {
  event: string;
  body: object;
  id?: string;
  signature?: string;
}

/** Dikirim tanpa Origin dan cookie, sama seperti GitHub. */
export function deliver(app: TestApp, { event, body, id = randomUUID(), signature }: Delivery) {
  // Spasi tambahan membuktikan bahwa yang diperiksa adalah byte aslinya.
  const content = JSON.stringify(body, null, 3);
  const hash = createHmac('sha256', WEBHOOK_SECRET).update(content).digest('hex');
  return request(app.getHttpServer())
    .post('/api/webhooks/github')
    .set('Content-Type', 'application/json')
    .set('X-GitHub-Event', event)
    .set('X-GitHub-Delivery', id)
    .set('X-Hub-Signature-256', signature ?? `sha256=${hash}`)
    .send(content);
}

export function origin(repository: FakeRepository) {
  return { installation: { id: repository.installationId }, repository: { id: repository.id } };
}

export function push(
  repository: FakeRepository,
  branch: string,
  messages: string[],
  distinct = true,
) {
  return {
    event: 'push',
    body: {
      ...origin(repository),
      ref: `refs/heads/${branch}`,
      deleted: false,
      commits: messages.map((message) => {
        const id = randomUUID();
        const url = `https://github.com/${repository.full_name}/commit/${id}`;
        return { id, message, url, timestamp: '2026-12-01T10:00:00+07:00', distinct };
      }),
    },
  };
}

export function pullRequestEvent(
  repository: FakeRepository,
  number = 1,
  action = 'edited',
  updatedAt?: Date,
) {
  const pull_request = { updated_at: updatedAt?.toISOString() };
  return { event: 'pull_request', body: { ...origin(repository), action, number, pull_request } };
}

export function reviewEvent(repository: FakeRepository, state: string, submittedAt?: Date) {
  return {
    event: 'pull_request_review',
    body: {
      ...origin(repository),
      action: 'submitted',
      pull_request: { number: 1 },
      review: { state, submitted_at: submittedAt?.toISOString() },
    },
  };
}

export function checkRunEvent(repository: FakeRepository, headSha: string) {
  const check_run = { head_sha: headSha };
  return { event: 'check_run', body: { ...origin(repository), action: 'completed', check_run } };
}

/** Tanpa pengirim, pesan dianggap berasal dari orang yang tidak dikenal. */
export function sentBy(delivery: Delivery, githubUserId: number): Delivery {
  return { ...delivery, body: { ...delivery.body, sender: { id: githubUserId } } };
}

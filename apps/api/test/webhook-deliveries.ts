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

export function pullRequestEvent(repository: FakeRepository, number = 1) {
  return { event: 'pull_request', body: { ...origin(repository), action: 'edited', number } };
}

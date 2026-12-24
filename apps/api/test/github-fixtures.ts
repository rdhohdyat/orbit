import type { FakeGithub } from './fake-github.js';
import type { TestClient } from './test-client.js';

type FakeRepository = ReturnType<FakeGithub['addRepository']>;
type FakeAccount = ReturnType<FakeGithub['addAccount']>;

/** Membuat akun GitHub lalu menautkannya. Tanpa `permission`, repositorinya tidak terlihat. */
export async function linkGithub(
  github: FakeGithub,
  client: TestClient,
  repository: FakeRepository,
  permission?: 'admin' | 'read',
): Promise<FakeAccount> {
  const account = github.addAccount();
  if (permission) {
    account.permissions.set(repository.id, permission);
  }
  const { body } = await client.post('/api/github/authorize').send({ returnTo: '/account' });
  const state = new URL(body.url).searchParams.get('state');
  await client.get('/api/github/callback').query({ state, code: account.login }).expect(302);
  return account;
}

export function connectRepository(
  client: TestClient,
  projectUrl: string,
  { installationId, id }: FakeRepository,
) {
  return client.post(`${projectUrl}/github/connection`).send({ installationId, repositoryId: id });
}

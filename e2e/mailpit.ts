import { expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';

const MAILPIT_URL = 'http://localhost:8025';

/** Menunggu email masuk ke Mailpit, lalu mengambil tautan di dalamnya. */
export async function getEmailedLink(
  request: APIRequestContext,
  to: string,
  subject: string,
): Promise<string> {
  let link: string | undefined;

  await expect(async () => {
    const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
    const search = await request.get(`${MAILPIT_URL}/api/v1/search?query=${query}`);
    const { messages }: { messages: { ID: string }[] } = await search.json();
    const id = messages[0]?.ID;
    expect(id, `Email "${subject}" untuk ${to}`).toBeDefined();

    const message = await request.get(`${MAILPIT_URL}/api/v1/message/${id}`);
    const { Text }: { Text: string } = await message.json();
    link = Text.match(/https?:\/\/\S+token=\S+/)?.[0];
    expect(link).toBeDefined();
  }).toPass({ timeout: 10_000 });

  return link ?? '';
}

import { z } from 'zod';

const optionalUrl = z.preprocess((value) => (value === '' ? undefined : value), z.url().optional());

const envSchema = z.object({
  apiUrl: z.url(),
  supportUrl: optionalUrl,
  channelUrl: optionalUrl,
});

export type Env = z.infer<typeof envSchema>;

type RawEnv = {
  apiUrl: string | undefined;
  supportUrl?: string | undefined;
  channelUrl?: string | undefined;
};

export function parseEnv(raw: RawEnv): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const field = result.error.issues[0]?.path[0];
    throw new Error(
      field === 'apiUrl'
        ? 'EXPO_PUBLIC_API_URL is missing or is not a valid URL. Set it in mobile/.env, e.g. http://192.168.1.10:8000'
        : 'EXPO_PUBLIC_SUPPORT_URL and EXPO_PUBLIC_CHANNEL_URL must be valid URLs when set',
    );
  }
  return result.data;
}

export const env = parseEnv({
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  supportUrl: process.env.EXPO_PUBLIC_SUPPORT_URL,
  channelUrl: process.env.EXPO_PUBLIC_CHANNEL_URL,
});

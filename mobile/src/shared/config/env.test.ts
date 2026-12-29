import { parseEnv } from './env';

describe('parseEnv', () => {
  it('returns the API url when valid', () => {
    expect(parseEnv({ apiUrl: 'http://192.168.1.10:8000' })).toEqual({
      apiUrl: 'http://192.168.1.10:8000',
    });
  });

  it('throws when the API url is missing', () => {
    expect(() => parseEnv({ apiUrl: undefined })).toThrow('EXPO_PUBLIC_API_URL');
  });

  it('throws when the API url is not a URL', () => {
    expect(() => parseEnv({ apiUrl: 'not a url' })).toThrow('EXPO_PUBLIC_API_URL');
  });

  it('returns the support and channel links when valid', () => {
    expect(
      parseEnv({
        apiUrl: 'http://localhost:8000',
        supportUrl: 'https://t.me/riletta_support',
        channelUrl: 'https://t.me/riletta',
      }),
    ).toEqual({
      apiUrl: 'http://localhost:8000',
      supportUrl: 'https://t.me/riletta_support',
      channelUrl: 'https://t.me/riletta',
    });
  });

  it('treats empty links as not set', () => {
    const env = parseEnv({ apiUrl: 'http://localhost:8000', supportUrl: '', channelUrl: '' });

    expect(env.supportUrl).toBeUndefined();
    expect(env.channelUrl).toBeUndefined();
  });

  it('throws when a link is not a URL', () => {
    expect(() => parseEnv({ apiUrl: 'http://localhost:8000', supportUrl: 'oops' })).toThrow(
      'EXPO_PUBLIC_SUPPORT_URL',
    );
  });
});

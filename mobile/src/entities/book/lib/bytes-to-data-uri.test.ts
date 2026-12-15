import { bytesToDataUri } from './bytes-to-data-uri';

describe('bytesToDataUri', () => {
  it('encodes bytes as a base64 data URI', () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer;

    expect(bytesToDataUri(bytes, 'image/jpeg')).toBe('data:image/jpeg;base64,/9j/4A==');
  });

  it('handles an empty body', () => {
    expect(bytesToDataUri(new ArrayBuffer(0), 'image/jpeg')).toBe('data:image/jpeg;base64,');
  });

  it('handles data larger than one chunk', () => {
    const bytes = new Uint8Array(0x8000 * 2 + 5).fill(65).buffer;

    const uri = bytesToDataUri(bytes, 'image/png');

    expect(uri.startsWith('data:image/png;base64,QUFB')).toBe(true);
    expect(atob(uri.slice('data:image/png;base64,'.length))).toBe('A'.repeat(0x8000 * 2 + 5));
  });
});

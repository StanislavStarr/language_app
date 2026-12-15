const CHUNK_SIZE = 0x8000;

export function bytesToDataUri(bytes: ArrayBuffer, mediaType: string): string {
  const view = new Uint8Array(bytes);
  let binary = '';
  for (let start = 0; start < view.length; start += CHUNK_SIZE) {
    binary += String.fromCharCode(...view.subarray(start, start + CHUNK_SIZE));
  }
  return `data:${mediaType};base64,${btoa(binary)}`;
}

import { bookFormData } from './book-form-data';

describe('bookFormData', () => {
  it('sends the picked file as a named Blob part, the only file part Expo fetch accepts', () => {
    const form = bookFormData({ uri: 'file:///cache/emma.epub', name: 'emma.epub', size: 10 });

    const part = form.get('file');

    expect(part).toBeInstanceOf(Blob);
    expect(part).toHaveProperty('name', 'emma.epub');
  });
});

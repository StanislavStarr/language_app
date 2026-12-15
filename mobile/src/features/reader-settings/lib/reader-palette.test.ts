import { readerPalette } from './reader-palette';

describe('readerPalette', () => {
  it('reads on warm paper in the light scheme with a soft toolbar', () => {
    const palette = readerPalette('light');

    expect(palette.background).toBe('#FFFCF7');
    expect(palette.toolbarBackground).toBe('#EEE7FA');
    expect(palette.bookmark).toBe('#865517');
  });

  it('reads on the dark plum surface with a filled toolbar in the dark scheme', () => {
    const palette = readerPalette('dark');

    expect(palette.background).toBe('#25212C');
    expect(palette.text).toBe('#F2EDF8');
    expect(palette.toolbarBackground).toBe('#7552C8');
    expect(palette.bookmark).toBe('#FFF1D9');
  });
});

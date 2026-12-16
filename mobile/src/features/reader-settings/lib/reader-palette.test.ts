import { panelBackground, readerPalette } from './reader-palette';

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

describe('panelBackground', () => {
  it('is the page colour a little darker and still translucent without warmth', () => {
    expect(panelBackground('#FFFCF7', 0)).toBe('rgba(240, 237, 232, 0.92)');
    expect(panelBackground('#25212C', 0)).toBe('rgba(35, 31, 41, 0.92)');
  });

  it('follows the warm tint of the page and stays a little darker than it', () => {
    expect(panelBackground('#FFFCF7', 1)).toBe('rgba(240, 210, 180, 0.92)');
    expect(panelBackground('#FFFCF7', 0.5)).toBe('rgba(240, 223, 206, 0.92)');
  });

  it('is part of the palette for the chosen warmth', () => {
    expect(readerPalette('light', 1).panelBackground).toBe('rgba(240, 210, 180, 0.92)');
    expect(readerPalette('light').panelBackground).toBe(panelBackground('#FFFCF7', 0));
  });
});

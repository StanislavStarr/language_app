import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { readerPalette } from '@/features/reader-settings';

import { ParagraphText } from './paragraph-text';

const PARAGRAPH = { id: 7, position: 1, text: 'Alice was beginning to get very tired.' };

async function renderParagraph(onSelectionChange = jest.fn()) {
  await render(
    <ParagraphText
      paragraph={PARAGRAPH}
      fontSize={18}
      lineHeight={28}
      palette={readerPalette('light')}
      onSelectionChange={onSelectionChange}
      registerInput={jest.fn()}
    />,
  );
  return onSelectionChange;
}

describe('ParagraphText', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports the selected word with its position in the paragraph', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const onSelectionChange = await renderParagraph();

    await fireEvent(screen.getByTestId('paragraph-7'), 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 9 } },
    });

    expect(onSelectionChange).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        preview: 'was',
        span: { paragraphId: 7, charStart: 6, charEnd: 9 },
      }),
    );
  });

  it('keeps the system selection menu on Android, where hiding it drops the selection on release', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderParagraph();

    expect(screen.getByTestId('paragraph-7').props.contextMenuHidden).toBe(false);
  });

  it('hides the system menu on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderParagraph();

    expect(screen.getByTestId('paragraph-7').props.contextMenuHidden).toBe(true);
  });
});

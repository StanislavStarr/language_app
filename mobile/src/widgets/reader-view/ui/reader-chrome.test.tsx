import { fireEvent, render, screen } from '@testing-library/react-native';

import { readerPalette } from '@/features/reader-settings';

import { ReaderHeader } from './reader-header';
import { ReaderPanel } from './reader-panel';
import { ReaderToolbar } from './reader-toolbar';

const palette = readerPalette('light');

describe('ReaderHeader', () => {
  it('shows the title and the percent and goes back', async () => {
    const onBack = jest.fn();
    await render(<ReaderHeader title="Emma" percent={34} palette={palette} onBack={onBack} />);

    expect(screen.getByText('Emma')).toBeOnTheScreen();
    expect(screen.getByLabelText('Прочитано 34%')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Назад' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('ReaderToolbar', () => {
  it('offers the navigation, the settings and the questions', async () => {
    const handlers = { onOpenNavigation: jest.fn(), onOpenSettings: jest.fn(), onAsk: jest.fn() };
    await render(<ReaderToolbar palette={palette} {...handlers} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Навигация' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Настройки чтения' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Спросить книгу' }));

    expect(handlers.onOpenNavigation).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(handlers.onAsk).toHaveBeenCalledTimes(1);
  });

  it('has no question button when the text is only being looked at', async () => {
    await render(
      <ReaderToolbar palette={palette} onOpenNavigation={jest.fn()} onOpenSettings={jest.fn()} />,
    );

    expect(screen.queryByRole('button', { name: 'Спросить книгу' })).not.toBeOnTheScreen();
  });
});

describe('ReaderPanel', () => {
  it('hides its content from the screen reader and from touches when not visible', async () => {
    await render(
      <ReaderPanel edge="top" offset={0} visible={false} backgroundColor="white">
        <ReaderHeader title="Emma" percent={1} palette={palette} onBack={jest.fn()} />
      </ReaderPanel>,
    );

    expect(screen.queryByRole('button', { name: 'Назад' })).not.toBeOnTheScreen();
  });
});

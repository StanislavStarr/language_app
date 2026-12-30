import { fireEvent, render, screen } from '@testing-library/react-native';

import { DEFAULT_FONT_SIZE } from '../lib/font-size';
import { useReaderSettingsStore } from '../model/reader-settings-store';
import { ReaderSettingsForm } from './reader-settings-form';

function adjust(name: string, action: 'increment' | 'decrement') {
  return fireEvent(screen.getByRole('adjustable', { name }), 'accessibilityAction', {
    nativeEvent: { actionName: action },
  });
}

describe('ReaderSettingsForm', () => {
  afterEach(() => {
    useReaderSettingsStore.getState().resetSettings();
  });

  it('shows the current size with its bounds and a preview that follows it', async () => {
    await render(<ReaderSettingsForm />);

    expect(screen.getByText(`Размер шрифта · ${String(DEFAULT_FONT_SIZE)}`)).toBeOnTheScreen();
    expect(screen.getByText('A · 16')).toBeOnTheScreen();
    expect(screen.getByText('A · 28')).toBeOnTheScreen();

    await adjust('Размер шрифта', 'increment');

    expect(screen.getByText(`Размер шрифта · ${String(DEFAULT_FONT_SIZE + 1)}`)).toBeOnTheScreen();
    expect(screen.getByText(/He had one notebook/)).toHaveStyle({
      fontSize: DEFAULT_FONT_SIZE + 1,
    });
  });

  it('changes brightness and warmth at once in the store', async () => {
    await render(<ReaderSettingsForm />);

    await adjust('Яркость', 'decrement');
    await adjust('Температура', 'increment');

    const { brightness, warmth } = useReaderSettingsStore.getState();
    expect(brightness).toBeLessThan(1);
    expect(brightness).not.toBeNull();
    expect(warmth).toBeGreaterThan(0);
  });

  it('shows the preview in the chosen theme, brightness and warmth', async () => {
    await render(<ReaderSettingsForm />);
    expect(screen.getByText(/He had one notebook/)).toHaveStyle({ color: '#292332' });

    await fireEvent.press(screen.getByRole('radio', { name: 'Тёмная' }));
    await adjust('Яркость', 'decrement');
    await adjust('Температура', 'increment');

    expect(screen.getByText(/He had one notebook/)).toHaveStyle({ color: '#F2EDF8' });
    expect(screen.getByTestId('reader-warmth')).not.toHaveStyle({ opacity: 0 });
  });

  it('switches off keeping the screen on while reading', async () => {
    await render(<ReaderSettingsForm />);
    expect(screen.getByRole('switch', { name: 'Не отключать экран при чтении' })).toBeChecked();

    await fireEvent(
      screen.getByRole('switch', { name: 'Не отключать экран при чтении' }),
      'valueChange',
      false,
    );

    expect(useReaderSettingsStore.getState().keepAwake).toBe(false);
  });

  it('switches the edge gestures off and on', async () => {
    await render(<ReaderSettingsForm />);
    const toggle = screen.getByRole('switch', { name: 'Жесты по краям' });
    expect(toggle).toBeChecked();

    await fireEvent(toggle, 'valueChange', false);
    expect(useReaderSettingsStore.getState().edgeGestures).toBe(false);

    await fireEvent(toggle, 'valueChange', true);
    expect(useReaderSettingsStore.getState().edgeGestures).toBe(true);
  });

  it('chooses the reading theme', async () => {
    await render(<ReaderSettingsForm />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Тёмная' }));

    expect(useReaderSettingsStore.getState().theme).toBe('dark');
  });

  it('brings every setting back with one button', async () => {
    await render(<ReaderSettingsForm />);
    await adjust('Размер шрифта', 'increment');
    await fireEvent.press(screen.getByRole('radio', { name: 'Тёмная' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Вернуть стандартные' }));

    expect(useReaderSettingsStore.getState()).toMatchObject({
      fontSize: DEFAULT_FONT_SIZE,
      theme: 'light',
      brightness: null,
      warmth: 0,
    });
  });
});

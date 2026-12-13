import { render, screen } from '@testing-library/react-native';

import { AppText } from './app-text';
import { COLORS, FONT_FAMILY, MAX_FONT_SCALE, TYPOGRAPHY } from './theme';

describe('AppText', () => {
  it('applies the font and size of its variant', async () => {
    await render(<AppText variant="label">Подпись</AppText>);

    expect(screen.getByText('Подпись')).toHaveStyle({
      fontFamily: FONT_FAMILY.semiBold,
      fontSize: TYPOGRAPHY.label.fontSize,
      color: COLORS.light.text,
    });
  });

  it('marks heading and title as headers', async () => {
    await render(
      <>
        <AppText variant="heading">Крупный</AppText>
        <AppText variant="title">Средний</AppText>
        <AppText>Обычный</AppText>
      </>,
    );

    expect(screen.getByRole('header', { name: 'Крупный' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Средний' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Обычный' })).toBeNull();
  });

  it('uses the muted color for the muted tone', async () => {
    await render(<AppText tone="muted">Тихий</AppText>);

    expect(screen.getByText('Тихий')).toHaveStyle({ color: COLORS.light.textMuted });
  });

  it('follows the system text size but not beyond the limit that keeps controls intact', async () => {
    await render(<AppText>Привет</AppText>);

    expect(screen.getByText('Привет').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
  });
});

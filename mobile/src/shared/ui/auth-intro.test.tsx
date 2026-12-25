import { render, screen } from '@testing-library/react-native';

import { AuthIntro } from './auth-intro';

describe('AuthIntro', () => {
  it('shows the logo above the heading and the text instead of a text label', async () => {
    await render(<AuthIntro heading="Создать аккаунт" text="Пояснение" />);

    expect(screen.getByRole('image', { name: 'Riletta' })).toBeOnTheScreen();
    expect(screen.getByText('Создать аккаунт')).toBeOnTheScreen();
    expect(screen.getByText('Пояснение')).toBeOnTheScreen();
    expect(screen.queryByText('LANGUAGE READER')).not.toBeOnTheScreen();
  });
});

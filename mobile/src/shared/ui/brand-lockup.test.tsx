import { render, screen } from '@testing-library/react-native';

import { BrandLockup } from './brand-lockup';

describe('BrandLockup', () => {
  it('is announced as the app name and is not a button', async () => {
    await render(<BrandLockup />);

    expect(screen.getByRole('image', { name: 'Riletta' })).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});

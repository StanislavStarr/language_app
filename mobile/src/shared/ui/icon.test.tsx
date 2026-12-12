import { render, screen } from '@testing-library/react-native';

import { Icon } from './icon';

describe('Icon', () => {
  it('renders without crashing', async () => {
    await render(<Icon name="book-outline" tone="primary" />);

    expect(screen.toJSON()).not.toBeNull();
  });
});

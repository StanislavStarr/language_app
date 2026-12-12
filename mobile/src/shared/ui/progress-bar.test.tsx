import { render, screen } from '@testing-library/react-native';

import { ProgressBar } from './progress-bar';

describe('ProgressBar', () => {
  it('reports the rounded percent', async () => {
    await render(<ProgressBar value={0.336} accessibilityLabel="Прочитано" />);

    expect(screen.getByRole('progressbar', { name: 'Прочитано' })).toHaveAccessibilityValue({
      now: 34,
    });
  });

  it('clamps values outside 0..1', async () => {
    await render(<ProgressBar value={2} accessibilityLabel="Прочитано" />);

    expect(screen.getByRole('progressbar', { name: 'Прочитано' })).toHaveAccessibilityValue({
      now: 100,
    });
  });
});

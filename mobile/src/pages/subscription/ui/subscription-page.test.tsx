import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SubscriptionPage } from './subscription-page';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function open() {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SubscriptionPage />
    </SafeAreaProvider>,
  );
}

describe('SubscriptionPage', () => {
  afterEach(() => {
    mockBack.mockReset();
  });

  it('lists what the subscription adds and says that it is coming soon', async () => {
    await open();

    expect(screen.getByText('Доступно с подпиской')).toBeOnTheScreen();
    expect(screen.getByText('Вопросы по книге')).toBeOnTheScreen();
    expect(screen.getByText('Значения от ИИ')).toBeOnTheScreen();
    expect(screen.getByText('Больше переводов')).toBeOnTheScreen();
    expect(screen.getByText('Скоро')).toBeOnTheScreen();
  });

  it('offers no purchase and no price', async () => {
    await open();

    expect(screen.queryByText(/₽|\$|руб|Купить|Оформить/)).not.toBeOnTheScreen();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('goes back with the only button', async () => {
    await open();

    await fireEvent.press(screen.getByRole('button', { name: 'Понятно' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

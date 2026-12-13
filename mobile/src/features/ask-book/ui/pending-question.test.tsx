import { render, screen } from '@testing-library/react-native';

import { PendingQuestion } from './pending-question';

describe('PendingQuestion', () => {
  it('shows the question and that the answer is being looked for', async () => {
    await render(<PendingQuestion question="Почему Сильвия заинтересовалась словами?" />);

    expect(screen.getByText('Почему Сильвия заинтересовалась словами?')).toBeOnTheScreen();
    expect(screen.getByText('Ищем ответ в книге')).toBeOnTheScreen();
    expect(screen.getByText('Учитываем только прочитанный фрагмент.')).toBeOnTheScreen();
  });
});

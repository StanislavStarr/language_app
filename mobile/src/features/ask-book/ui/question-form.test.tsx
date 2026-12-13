import { fireEvent, render, screen } from '@testing-library/react-native';

import { QuestionForm } from './question-form';

describe('QuestionForm', () => {
  it('counts the characters out of 300 and reports typing', async () => {
    const onChange = jest.fn();
    await render(<QuestionForm value="Кто это?" onChange={onChange} />);

    expect(screen.getByText('8 / 300')).toBeOnTheScreen();
    expect(screen.getByLabelText('Твой вопрос').props.maxLength).toBe(300);
    await fireEvent.changeText(screen.getByLabelText('Твой вопрос'), 'Кто она?');

    expect(onChange).toHaveBeenCalledWith('Кто она?');
  });
});

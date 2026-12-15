import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSwipeStore } from '@/shared/lib';

import { AppText } from './app-text';
import { Screen } from './screen';
import { type Scroller, useScroller } from './use-scroller';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function scrollingEnabled(): unknown {
  let node = screen.getByText('Содержимое').parent;
  while (node && node.props.scrollEnabled === undefined) {
    node = node.parent;
  }
  return node?.props.scrollEnabled;
}

describe('Screen', () => {
  it.each([false, true])(
    'renders content and the pinned footer (scrollable=%s)',
    async (scrollable) => {
      await render(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <Screen scrollable={scrollable} footer={<AppText>Сохранить</AppText>}>
            <AppText>Содержимое</AppText>
          </Screen>
        </SafeAreaProvider>,
      );

      expect(screen.getByText('Содержимое')).toBeOnTheScreen();
      expect(screen.getByText('Сохранить')).toBeOnTheScreen();
    },
  );

  it('closes an open swipe action when the content starts to scroll', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <Screen scrollable>
          <AppText>Содержимое</AppText>
        </Screen>
      </SafeAreaProvider>,
    );
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await fireEvent(screen.getByText('Содержимое'), 'scrollBeginDrag');

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('hands the scrolling over to a scroller and lets it switch scrolling off', async () => {
    let scroller: Scroller | undefined;
    function Harness() {
      scroller = useScroller();
      return (
        <Screen scrollable scroller={scroller}>
          <AppText>Содержимое</AppText>
        </Screen>
      );
    }
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <Harness />
      </SafeAreaProvider>,
    );
    expect(scroller?.ref.current).not.toBeNull();
    expect(scrollingEnabled()).toBe(true);

    await act(() => {
      scroller?.setEnabled(false);
    });

    expect(scrollingEnabled()).toBe(false);
  });
});

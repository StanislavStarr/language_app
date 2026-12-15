import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppText } from './app-text';
import { Screen } from './screen';
import { type Scroller, useScroller } from './use-scroller';

const VIEWPORT = 600;
const CONTENT = 1000;

const initialMetrics = {
  frame: { x: 0, y: 0, width: 320, height: VIEWPORT },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

let current: Scroller | undefined;

function Harness() {
  const scroller = useScroller();
  useEffect(() => {
    current = scroller;
  });
  return (
    <Screen scrollable scroller={scroller}>
      <AppText>Содержимое</AppText>
    </Screen>
  );
}

function listHost() {
  let node = screen.getByText('Содержимое').parent;
  while (node && node.props.onScroll === undefined) {
    node = node.parent;
  }
  if (!node) {
    throw new Error('The scroll view is not rendered');
  }
  return node;
}

async function setUp() {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <Harness />
    </SafeAreaProvider>,
  );
  const list = listHost();
  await fireEvent(list, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 320, height: VIEWPORT } },
  });
  await fireEvent(list, 'contentSizeChange', 320, CONTENT);
  const target = current?.ref.current;
  if (!target) {
    throw new Error('The scroll view is not attached');
  }
  const scrollTo = jest.spyOn(target, 'scrollTo').mockImplementation(() => undefined);
  scrollTo.mockClear();
  return { list, scrollTo, target };
}

function scroller(): Scroller {
  if (!current) {
    throw new Error('The scroller is not rendered');
  }
  return current;
}

describe('useScroller', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('scrolls by a distance and remembers the offset', async () => {
    const { scrollTo } = await setUp();

    scroller().scrollBy(40);

    expect(scrollTo).toHaveBeenCalledWith({ y: 40, animated: false });
    expect(scroller().offset()).toBe(40);
  });

  it('never scrolls past the start or the end of the content', async () => {
    const { scrollTo } = await setUp();

    scroller().scrollBy(-50);
    expect(scrollTo).not.toHaveBeenCalled();

    scroller().scrollBy(900);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: CONTENT - VIEWPORT, animated: false });
    scroller().scrollBy(10);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('follows the scroll events of the view', async () => {
    const { list } = await setUp();

    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y: 120 } } });

    expect(scroller().offset()).toBe(120);
  });

  it('reports the visible area of the list in window coordinates', async () => {
    const { target } = await setUp();
    jest.spyOn(target, 'measureInWindow').mockImplementation((done) => {
      done(0, 80, 320, VIEWPORT);
    });
    const done = jest.fn();

    scroller().measureViewport(done);

    expect(done).toHaveBeenCalledWith({ top: 80, bottom: 80 + VIEWPORT });
  });

  it('can switch the scrolling off and on', async () => {
    await setUp();

    await act(() => {
      scroller().setEnabled(false);
    });

    expect(scroller().enabled).toBe(false);
    expect(listHost().props.scrollEnabled).toBe(false);
  });
});

import { type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';

export type ViewportEdges = { top: number; bottom: number };

export type Scroller = {
  ref: RefObject<ScrollViewInstance | null>;
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  offset: () => number;
  scrollBy: (delta: number) => void;
  measureViewport: (done: (edges: ViewportEdges) => void) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  onContentSizeChange: (width: number, height: number) => void;
};

export function useScroller(): Scroller {
  const ref = useRef<ScrollViewInstance>(null);
  const metrics = useRef({ offset: 0, viewport: 0, content: 0 });
  const [enabled, setEnabled] = useState(true);

  const offset = useCallback(() => metrics.current.offset, []);
  const scrollBy = useCallback((delta: number) => {
    const { offset: current, viewport, content } = metrics.current;
    const next = Math.min(Math.max(current + delta, 0), Math.max(content - viewport, 0));
    if (next === current) {
      return;
    }
    metrics.current.offset = next;
    ref.current?.scrollTo({ y: next, animated: false });
  }, []);
  const measureViewport = useCallback((done: (edges: ViewportEdges) => void) => {
    ref.current?.measureInWindow((_x, y, _width, height) => {
      done({ top: y, bottom: y + height });
    });
  }, []);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    metrics.current.offset = event.nativeEvent.contentOffset.y;
  }, []);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    metrics.current.viewport = event.nativeEvent.layout.height;
  }, []);
  const onContentSizeChange = useCallback((_width: number, height: number) => {
    metrics.current.content = height;
  }, []);

  return useMemo(
    () => ({
      ref,
      enabled,
      setEnabled,
      offset,
      scrollBy,
      measureViewport,
      onScroll,
      onLayout,
      onContentSizeChange,
    }),
    [enabled, offset, scrollBy, measureViewport, onScroll, onLayout, onContentSizeChange],
  );
}

import { renderHook } from '@testing-library/react-native';

import { useNoticeStore } from '@/shared/lib';

import { EDGE_HINT_MESSAGE } from '../config/edge-zone';
import { useReaderSettingsStore } from './reader-settings-store';
import { useEdgeGestureHint } from './use-edge-gesture-hint';

describe('useEdgeGestureHint', () => {
  beforeEach(async () => {
    await useReaderSettingsStore.persist.rehydrate();
    useReaderSettingsStore.setState({ edgeGestures: true, edgeHintSeen: false });
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  it('shows the hint once on the first visit and remembers it', async () => {
    const first = await renderHook(() => {
      useEdgeGestureHint();
    });

    expect(useNoticeStore.getState().notice?.message).toBe(EDGE_HINT_MESSAGE);
    expect(useReaderSettingsStore.getState().edgeHintSeen).toBe(true);

    useNoticeStore.setState({ notice: null, queue: [] });
    await first.unmount();
    await renderHook(() => {
      useEdgeGestureHint();
    });

    expect(useNoticeStore.getState().notice).toBeNull();
  });

  it('stays silent while the edge gestures are switched off', async () => {
    useReaderSettingsStore.setState({ edgeGestures: false });

    await renderHook(() => {
      useEdgeGestureHint();
    });

    expect(useNoticeStore.getState().notice).toBeNull();
    expect(useReaderSettingsStore.getState().edgeHintSeen).toBe(false);
  });
});

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, type LayoutRectangle } from 'react-native';

import { closeOpenSwipeRow, useReduceMotion } from '@/shared/lib';
import type { Scroller, ViewportEdges } from '@/shared/ui';

import { edgeScrollSpeed, type RowSlot, rowStep, targetIndex } from '../lib/drag-reorder';

const EDGE_ZONE = 72;
const MAX_EDGE_SPEED = 16;
const AUTOSCROLL_INTERVAL_MS = 16;
const SETTLE_MS = 140;

export type ActiveDrag = {
  id: string;
  from: number;
  to: number;
  step: number;
};

export type DragReorder = {
  active: ActiveDrag | null;
  dragY: Animated.Value;
  measure: (id: string, layout: LayoutRectangle) => void;
  begin: (id: string) => void;
  move: (id: string, dy: number, fingerY: number) => void;
  end: (id: string) => void;
  cancel: (id: string) => void;
};

type Options = {
  ids: readonly string[];
  onMove: (from: number, to: number) => void;
  scroller: Scroller;
};

type Session = {
  id: string;
  from: number;
  to: number;
  slots: readonly RowSlot[];
  startOffset: number;
  dy: number;
  fingerY: number | null;
  edges: ViewportEdges | null;
  settling: boolean;
  timer: ReturnType<typeof setInterval>;
};

export function useDragReorder({ ids, onMove, scroller }: Options): DragReorder {
  const [active, setActive] = useState<ActiveDrag | null>(null);
  const [dragY] = useState(() => new Animated.Value(0));
  const [layouts] = useState(() => new Map<string, RowSlot>());
  const session = useRef<Session | null>(null);
  const reduceMotion = useReduceMotion();
  const latest = useRef({ ids, onMove, scroller, reduceMotion });

  useLayoutEffect(() => {
    latest.current = { ids, onMove, scroller, reduceMotion };
  });

  const refresh = useCallback(() => {
    const current = session.current;
    if (current === null) {
      return;
    }
    const offset = current.dy + (latest.current.scroller.offset() - current.startOffset);
    dragY.setValue(offset);
    const to = targetIndex(current.slots, current.from, offset);
    if (to !== current.to) {
      current.to = to;
      setActive((previous) => (previous === null ? previous : { ...previous, to }));
    }
  }, [dragY]);

  const autoscroll = useCallback(() => {
    const current = session.current;
    if (current === null || current.edges === null || current.fingerY === null) {
      return;
    }
    const speed = edgeScrollSpeed(current.fingerY, current.edges, EDGE_ZONE, MAX_EDGE_SPEED);
    if (speed !== 0) {
      latest.current.scroller.scrollBy(speed);
      refresh();
    }
  }, [refresh]);

  const measure = useCallback(
    (id: string, layout: LayoutRectangle) => {
      layouts.set(id, { top: layout.y, height: layout.height });
    },
    [layouts],
  );

  const begin = useCallback(
    (id: string) => {
      const { ids: order, scroller: control } = latest.current;
      const from = order.indexOf(id);
      const slots = order.flatMap((rowId) => {
        const slot = layouts.get(rowId);
        return slot === undefined ? [] : [slot];
      });
      if (from < 0 || slots.length !== order.length || session.current !== null) {
        return;
      }
      closeOpenSwipeRow();
      control.setEnabled(false);
      const next: Session = {
        id,
        from,
        to: from,
        slots,
        startOffset: control.offset(),
        dy: 0,
        fingerY: null,
        edges: null,
        settling: false,
        timer: setInterval(autoscroll, AUTOSCROLL_INTERVAL_MS),
      };
      session.current = next;
      control.measureViewport((edges) => {
        next.edges = edges;
      });
      setActive({ id, from, to: from, step: rowStep(slots, from) });
    },
    [layouts, autoscroll],
  );

  const move = useCallback(
    (id: string, dy: number, fingerY: number) => {
      const current = session.current;
      if (current === null || current.id !== id || current.settling) {
        return;
      }
      current.dy = dy;
      current.fingerY = fingerY;
      refresh();
    },
    [refresh],
  );

  const release = useCallback(
    (id: string, commit: boolean) => {
      const current = session.current;
      if (current === null || current.id !== id || current.settling) {
        return;
      }
      current.settling = true;
      clearInterval(current.timer);
      if (!commit) {
        current.to = current.from;
        setActive((previous) => (previous === null ? previous : { ...previous, to: current.from }));
      }
      const target =
        (current.slots[current.to]?.top ?? 0) - (current.slots[current.from]?.top ?? 0);
      Animated.timing(dragY, {
        toValue: target,
        duration: latest.current.reduceMotion ? 0 : SETTLE_MS,
        useNativeDriver: false,
      }).start(() => {
        if (session.current !== current) {
          return;
        }
        session.current = null;
        latest.current.scroller.setEnabled(true);
        setActive(null);
        if (current.to !== current.from) {
          latest.current.onMove(current.from, current.to);
        }
      });
    },
    [dragY],
  );

  const end = useCallback(
    (id: string) => {
      release(id, true);
    },
    [release],
  );

  const cancel = useCallback(
    (id: string) => {
      release(id, false);
    },
    [release],
  );

  useLayoutEffect(() => {
    if (active === null) {
      dragY.setValue(0);
    }
  }, [active, dragY]);

  useEffect(
    () => () => {
      const current = session.current;
      if (current !== null) {
        clearInterval(current.timer);
        session.current = null;
        dragY.stopAnimation();
        latest.current.scroller.setEnabled(true);
      }
    },
    [dragY],
  );

  return { active, dragY, measure, begin, move, end, cancel };
}

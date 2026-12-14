import { useCallback, useRef, useState } from 'react';
import { Platform, type ViewInstance } from 'react-native';

export function useKeyboardOffset() {
  const frame = useRef<ViewInstance | null>(null);
  const [offset, setOffset] = useState(0);

  const attachFrame = useCallback((node: ViewInstance | null) => {
    frame.current = node;
  }, []);
  const handleLayout = useCallback(() => {
    if (Platform.OS !== 'ios') {
      return;
    }
    frame.current?.measureInWindow((_x, windowY) => {
      setOffset(windowY);
    });
  }, []);

  return { attachFrame, handleLayout, offset };
}

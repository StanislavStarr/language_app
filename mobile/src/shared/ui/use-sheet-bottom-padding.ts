import { useContext } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

export function useSheetBottomPadding(base: number): number {
  const insets = useContext(SafeAreaInsetsContext);
  return base + (insets?.bottom ?? 0);
}

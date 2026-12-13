import { useKeepAwake } from 'expo-keep-awake';

export function KeepScreenAwake() {
  useKeepAwake();
  return null;
}

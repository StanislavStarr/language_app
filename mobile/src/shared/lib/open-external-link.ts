import { Linking } from 'react-native';

import { showNotice } from './notice-store';

export const LINK_OPEN_FAILED_NOTICE =
  'Не удалось открыть ссылку. Проверьте, что Telegram установлен';

export async function openExternalLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    showNotice({ message: LINK_OPEN_FAILED_NOTICE });
  }
}

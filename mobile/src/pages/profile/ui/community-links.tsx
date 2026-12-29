import { Linking, View } from 'react-native';

import { env } from '@/shared/config';
import { showNotice } from '@/shared/lib';
import { AppText, Button, Card, SPACING } from '@/shared/ui';

export const LINK_OPEN_FAILED_NOTICE =
  'Не удалось открыть Telegram. Установите приложение и повторите';

async function openLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    showNotice({ message: LINK_OPEN_FAILED_NOTICE });
  }
}

type LinkButtonProps = {
  label: string;
  url: string | undefined;
};

function LinkButton({ label, url }: LinkButtonProps) {
  if (url === undefined) {
    return null;
  }
  return (
    <Button
      label={label}
      variant="secondary"
      onPress={() => {
        void openLink(url);
      }}
    />
  );
}

export function CommunityLinks() {
  if (env.supportUrl === undefined && env.channelUrl === undefined) {
    return null;
  }
  return (
    <>
      <AppText variant="title">Связь</AppText>
      <Card>
        <View style={{ gap: SPACING.s12 }}>
          <LinkButton label="Поддержка" url={env.supportUrl} />
          <LinkButton label="Канал" url={env.channelUrl} />
        </View>
      </Card>
    </>
  );
}

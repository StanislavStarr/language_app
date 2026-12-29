import { View } from 'react-native';

import { env } from '@/shared/config';
import { openExternalLink } from '@/shared/lib';
import { AppText, Button, Card, SPACING } from '@/shared/ui';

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
        void openExternalLink(url);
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

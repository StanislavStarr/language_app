import { env } from '@/shared/config';
import { openExternalLink } from '@/shared/lib';

import { Button } from './button';

type Props = {
  label: string;
};

export function SupportLink({ label }: Props) {
  const { supportUrl } = env;
  if (supportUrl === undefined) {
    return null;
  }
  return (
    <Button
      label={label}
      variant="link"
      onPress={() => {
        void openExternalLink(supportUrl);
      }}
    />
  );
}

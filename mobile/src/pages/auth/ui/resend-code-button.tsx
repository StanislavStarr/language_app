import { Button } from '@/shared/ui';

import { useResendCountdown } from '../model/use-resend-countdown';

type Props = {
  onResend: () => void;
  busy?: boolean;
};

export function ResendCodeButton({ onResend, busy = false }: Props) {
  const { remaining, restart } = useResendCountdown();
  const waiting = remaining > 0;

  return (
    <Button
      label={waiting ? `Отправить код ещё раз через ${remaining} с` : 'Отправить код ещё раз'}
      variant="link"
      disabled={waiting || busy}
      onPress={() => {
        onResend();
        restart();
      }}
    />
  );
}

import { AppText, Button } from '@/shared/ui';

import { useResendCountdown } from '../model/use-resend-countdown';

type Props = {
  onResend: () => void;
  busy?: boolean;
};

export const MAIL_NOT_RECEIVED_SUPPORT_LABEL = 'Не пришло письмо? Написать в поддержку';

export const RESEND_HINT =
  'Письмо может идти до минуты, загляни в «Спам». Новый код можно запросить раз в минуту, не больше 5 раз в час.';

export function ResendCodeButton({ onResend, busy = false }: Props) {
  const { remaining, restart } = useResendCountdown();
  const waiting = remaining > 0;

  return (
    <>
      <AppText variant="caption" tone="muted">
        {RESEND_HINT}
      </AppText>
      <Button
        label={waiting ? `Отправить код ещё раз через ${remaining} с` : 'Отправить код ещё раз'}
        variant="link"
        disabled={waiting || busy}
        onPress={() => {
          onResend();
          restart();
        }}
      />
    </>
  );
}

import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { endSession } from '@/entities/session';
import { type CefrLevel, CefrLevelPicker, type UserProfile } from '@/entities/user';
import { useUpdateProfile } from '@/features/update-profile';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Card, FormError, Screen } from '@/shared/ui';

import {
  LEARNING_LANGUAGE,
  LEVEL_HINT,
  LEVEL_QUESTION,
  LEVEL_STEP,
  LEVEL_UNSURE,
  NATIVE_LANGUAGE,
  NEXT_LABEL,
  ONBOARDING_HEADLINE,
  ONBOARDING_SUBTITLE,
  OPENAI_NOTICE,
  START_LABEL,
  WELCOME_STEP,
} from '../config/copy';

type Props = {
  user: UserProfile;
};

export function OnboardingForm({ user }: Props) {
  const [step, setStep] = useState<'welcome' | 'level'>('welcome');
  const [cefrLevel, setCefrLevel] = useState<CefrLevel | null>(null);
  const { mutate, isPending, error } = useUpdateProfile();

  const start = () => {
    if (cefrLevel !== null) {
      mutate({
        cefr_level: cefrLevel,
        answer_language: user.answer_language,
        complete_onboarding: true,
      });
    }
  };

  useEffect(() => {
    if (step !== 'level') {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep('welcome');
      return true;
    });
    return () => {
      subscription.remove();
    };
  }, [step]);

  if (step === 'welcome') {
    return (
      <Screen
        belowHeader
        scrollable
        footer={
          <>
            <Button
              label={NEXT_LABEL}
              onPress={() => {
                setStep('level');
              }}
            />
            <Button
              label="Выйти из аккаунта"
              variant="link"
              onPress={() => {
                void endSession();
              }}
            />
          </>
        }
      >
        <Stack.Screen options={{ title: 'Добро пожаловать' }} />
        <AppText variant="label" tone="primary">
          {WELCOME_STEP}
        </AppText>
        <AppText variant="heading">{ONBOARDING_HEADLINE}</AppText>
        <AppText tone="muted">{ONBOARDING_SUBTITLE}</AppText>
        <Card>
          <AppText variant="button">Родной язык</AppText>
          <AppText variant="caption" tone="muted">
            {NATIVE_LANGUAGE}
          </AppText>
        </Card>
        <Card>
          <AppText variant="button">Хочу изучать</AppText>
          <AppText variant="caption" tone="muted">
            {LEARNING_LANGUAGE}
          </AppText>
        </Card>
        <AppText variant="caption" tone="muted">
          {OPENAI_NOTICE}
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen
      belowHeader
      scrollable
      footer={
        <>
          <Button
            label={START_LABEL}
            onPress={start}
            disabled={cefrLevel === null}
            loading={isPending}
          />
          <Button
            label="Назад"
            variant="link"
            disabled={isPending}
            onPress={() => {
              setStep('welcome');
            }}
          />
        </>
      }
    >
      <Stack.Screen options={{ title: 'Твой уровень' }} />
      <AppText variant="label" tone="primary">
        {LEVEL_STEP}
      </AppText>
      <AppText variant="heading">{LEVEL_QUESTION}</AppText>
      <AppText variant="caption" tone="muted">
        {LEVEL_HINT}
      </AppText>
      <CefrLevelPicker value={cefrLevel} onChange={setCefrLevel} disabled={isPending} />
      <AppText variant="caption" tone="muted">
        {LEVEL_UNSURE}
      </AppText>
      {error ? <FormError message={getErrorMessage(error)} /> : null}
    </Screen>
  );
}

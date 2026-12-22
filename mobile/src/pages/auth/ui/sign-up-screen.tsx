import { useRouter } from 'expo-router';

import { useSignUp } from '../api/use-sign-up';
import { SignUpPage, type SignUpValues } from './sign-up-page';

export function SignUpScreen() {
  const router = useRouter();
  const signUp = useSignUp();

  const submit = (values: SignUpValues) => {
    signUp.mutate(values, {
      onSuccess: (email) => {
        router.push({ pathname: '/verify-email', params: { email } });
      },
    });
  };

  return (
    <SignUpPage
      loading={signUp.isPending}
      error={signUp.error}
      onSubmit={submit}
      onSignIn={() => {
        router.dismissTo('/sign-in');
      }}
    />
  );
}

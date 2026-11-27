import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { DemoBanner, describeError } from '@/components/feedback';
import { AppText, Button, Card, Screen, TextField, type TextInputHandle } from '@/components/ui';
import { LIMITS, registerSchema, type RegisterInput, type RegisterOutput } from '@/domain/schemas';
import { spacing } from '@/theme';

import { useRegister } from './hooks';

export function RegisterScreen() {
  const register = useRegister();
  const emailRef = useRef<TextInputHandle>(null);
  const passwordRef = useRef<TextInputHandle>(null);

  const { control, handleSubmit } = useForm<RegisterInput, unknown, RegisterOutput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: '', password: '' },
    mode: 'onTouched',
  });

  const submit = handleSubmit((values) => {
    if (register.isPending) return;
    register.mutate(values);
  });

  return (
    <Screen testID="register-screen">
      <AppText variant="body" tone="secondary">
        We only ask for a name your roommates will recognise and an email. No phone number, school
        or address.
      </AppText>
      <DemoBanner message="Demo mode: this account only exists on this phone until the app restarts. Your password is not stored." />
      <Card>
        <View style={styles.form}>
          <Controller
            control={control}
            name="displayName"
            render={({ field, fieldState }) => (
              <TextField
                label="Name"
                helper="Shown to your roommates"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                autoComplete="name"
                textContentType="name"
                maxLength={LIMITS.displayNameMax}
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
                testID="register-name"
              />
            )}
          />
          <Controller
            control={control}
            name="email"
            render={({ field, fieldState }) => (
              <TextField
                ref={emailRef}
                label="Email"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                maxLength={LIMITS.emailMax}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                testID="register-email"
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field, fieldState }) => (
              <TextField
                ref={passwordRef}
                label="Password"
                helper={`At least ${LIMITS.passwordMin} characters`}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                maxLength={LIMITS.passwordMax}
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
                testID="register-password"
              />
            )}
          />
          {register.error ? (
            <AppText variant="footnote" tone="danger" accessibilityRole="alert">
              {describeError(register.error).message}
            </AppText>
          ) : null}
          <Button
            title="Create account"
            size="lg"
            onPress={submit}
            loading={register.isPending}
            testID="register-submit"
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});

import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Mascot } from '@/components/brand/Mascot';
import { DemoBanner, describeError } from '@/components/feedback';
import {
  AppText,
  Appear,
  Avatar,
  Button,
  Card,
  HeroCard,
  ListRow,
  Screen,
  TextField,
  type TextInputHandle,
} from '@/components/ui';
import { signInSchema, type SignInInput, type SignInOutput } from '@/domain/schemas';
import { spacing, useColors } from '@/theme';

import { useDemoAccounts, useSignIn } from './hooks';

export function SignInScreen() {
  const colors = useColors();
  const signIn = useSignIn();
  const demo = useDemoAccounts();
  const passwordRef = useRef<TextInputHandle>(null);

  const { control, handleSubmit, formState } = useForm<SignInInput, unknown, SignInOutput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });

  const submit = handleSubmit((values) => {
    if (signIn.isPending) return;
    signIn.mutate(values);
  });

  const demoAccounts = (demo.data ?? []).filter((a) => a.email !== 'ella@example.com');

  return (
    <Screen edgeTop testID="sign-in-screen">
      <Appear index={0}>
        <HeroCard>
          <View style={styles.brand}>
            <View style={styles.brandRow}>
              <AppText
                variant="display"
                accessibilityRole="header"
                style={[styles.flex, { color: colors.onHero }]}>
                MyRoomie
              </AppText>
              <Mascot mood="wave" size={92} />
            </View>
            <AppText variant="body" style={{ color: colors.onHero }}>
              Dorm expenses, together. See who loaded Meralco last and who owes what, without the
              awkward math.
            </AppText>
          </View>
        </HeroCard>
      </Appear>

      <DemoBanner message="Demo mode: no real account is created and any password works. Sample data resets when the app restarts." />

      <Card>
        <View style={styles.form}>
          <Controller
            control={control}
            name="email"
            render={({ field, fieldState }) => (
              <TextField
                label="Email"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                testID="sign-in-email"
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
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
                testID="sign-in-password"
              />
            )}
          />
          {signIn.error ? (
            <AppText variant="footnote" tone="danger" accessibilityRole="alert">
              {describeError(signIn.error).message}
            </AppText>
          ) : null}
          <Button
            title="Sign in"
            size="lg"
            onPress={submit}
            loading={signIn.isPending}
            disabled={formState.isSubmitting}
            testID="sign-in-submit"
          />
        </View>
      </Card>

      <View style={styles.registerRow}>
        <AppText variant="subhead" tone="secondary">
          New here?
        </AppText>
        <Link href="/register" asChild>
          <Button title="Create an account" variant="ghost" />
        </Link>
      </View>

      {demoAccounts.length > 0 ? (
        <View style={styles.demo}>
          <AppText variant="headline" accessibilityRole="header">
            Try a demo roommate
          </AppText>
          <Card padded={false}>
            {demoAccounts.map((account, index) => (
              <ListRow
                key={account.id}
                title={account.displayName}
                subtitle={account.email}
                divider={index > 0}
                leading={<Avatar name={account.displayName} seed={account.id} size={36} />}
                accessibilityLabel={`Sign in as ${account.displayName}, demo account`}
                onPress={() =>
                  signIn.isPending
                    ? undefined
                    : signIn.mutate({ email: account.email, password: 'demo' })
                }
                testID={`demo-account-${index}`}
              />
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  brand: { gap: spacing.xs, paddingVertical: spacing.xs },
  form: { gap: spacing.md },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
  },
  demo: { gap: spacing.xs },
});

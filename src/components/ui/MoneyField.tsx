import { sanitizePesoTyping } from '@/domain/money';

import { AppText } from './AppText';
import { TextField, type TextFieldProps } from './TextField';

export interface MoneyFieldProps extends Omit<
  TextFieldProps,
  'keyboardType' | 'onChangeText' | 'value' | 'prefix'
> {
  /** The typed peso text, e.g. "400.50". Converted to centavos by the form schema. */
  value: string;
  onChangeText: (value: string) => void;
}

/** Peso amount input. Keeps the raw text as a string so no floating point ever enters state. */
export function MoneyField({ value, onChangeText, ...props }: MoneyFieldProps) {
  return (
    <TextField
      {...props}
      value={value}
      onChangeText={(text) => onChangeText(sanitizePesoTyping(text))}
      keyboardType="decimal-pad"
      inputMode="decimal"
      placeholder="0.00"
      maxLength={13}
      prefix={
        <AppText variant="title2" tone="secondary" accessibilityElementsHidden>
          ₱
        </AppText>
      }
    />
  );
}

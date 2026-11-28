import { z } from 'zod';

import { EXPENSE_CATEGORIES, SETTLEMENT_METHODS } from './models';

import { MAX_AMOUNT_CENTAVOS, formatPHP, parsePesoInput } from './money';

const MERALCO_BILLING = ['prepaid', 'postpaid'] as const;
const SPLIT_MODES = ['equal', 'none'] as const;

/**
 * Shared validation rules (FRONTEND_ARCHITECTURE.md §13). These improve usability only;
 * the backend must repeat every check because client validation is not a security boundary.
 */
export const LIMITS = {
  roomNameMin: 2,
  roomNameMax: 60,
  displayNameMin: 2,
  displayNameMax: 40,
  emailMax: 254,
  passwordMin: 8,
  passwordMax: 128,
  joinCodeLength: 6,
  descriptionMin: 2,
  descriptionMax: 60,
  noteMax: 200,
  referenceMax: 64,
} as const;

/** Characters used in join codes. Look-alikes (0/O, 1/I/L) are left out. */
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Uppercases and strips spaces/dashes so "abc-234" and "ABC 234" are the same code. */
export function normalizeJoinCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, LIMITS.joinCodeLength + 4);
}

// Remove control characters and collapse whitespace in free text.
function cleanText(value: string): string {
  return value
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const optionalText = (max: number, label: string) =>
  z
    .string()
    .transform(cleanText)
    .pipe(z.string().max(max, `${label} must be ${max} characters or fewer.`))
    .transform((value) => (value === '' ? undefined : value));

export const amountSchema = z
  .string()
  .superRefine((value, ctx) => {
    if (value.trim() === '') {
      ctx.addIssue({ code: 'custom', message: 'Enter an amount.' });
      return;
    }
    const centavos = parsePesoInput(value);
    if (centavos === null) {
      ctx.addIssue({ code: 'custom', message: 'Use numbers with up to two decimal places.' });
    } else if (centavos <= 0) {
      ctx.addIssue({ code: 'custom', message: 'The amount must be more than ₱0.00.' });
    } else if (centavos > MAX_AMOUNT_CENTAVOS) {
      ctx.addIssue({
        code: 'custom',
        message: `The amount can't be more than ${formatPHP(MAX_AMOUNT_CENTAVOS)}.`,
      });
    }
  })
  .transform((value) => parsePesoInput(value) as number);

export const roomNameSchema = z
  .string()
  .transform(cleanText)
  .pipe(
    z
      .string()
      .min(LIMITS.roomNameMin, `Room name needs at least ${LIMITS.roomNameMin} characters.`)
      .max(LIMITS.roomNameMax, `Room name must be ${LIMITS.roomNameMax} characters or fewer.`),
  );

export const createRoomSchema = z.object({ name: roomNameSchema });

export const joinRoomSchema = z.object({
  code: z
    .string()
    .transform(normalizeJoinCode)
    .pipe(
      z
        .string()
        .length(LIMITS.joinCodeLength, `Join codes have ${LIMITS.joinCodeLength} characters.`)
        .regex(
          new RegExp(`^[${JOIN_CODE_ALPHABET}]+$`),
          'That code has characters we never use. Check it and try again.',
        ),
    ),
});

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(LIMITS.emailMax, 'That email is too long.')
  .pipe(z.email('Enter a valid email address.'));

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(LIMITS.passwordMax, 'That password is too long.'),
});

export const registerSchema = z.object({
  displayName: z
    .string()
    .transform(cleanText)
    .pipe(
      z
        .string()
        .min(LIMITS.displayNameMin, `Use at least ${LIMITS.displayNameMin} characters.`)
        .max(LIMITS.displayNameMax, `Use ${LIMITS.displayNameMax} characters or fewer.`),
    ),
  email: emailSchema,
  password: z
    .string()
    .min(LIMITS.passwordMin, `Use at least ${LIMITS.passwordMin} characters.`)
    .max(LIMITS.passwordMax, 'That password is too long.')
    // Matches the Supabase Auth setting "letters and digits".
    .regex(/[A-Za-z]/, 'Include at least one letter.')
    .regex(/[0-9]/, 'Include at least one number.'),
});

export const expenseFormSchema = z
  .object({
    category: z.enum(EXPENSE_CATEGORIES),
    meralcoBilling: z.enum(MERALCO_BILLING).optional(),
    splitMode: z.enum(SPLIT_MODES),
    amount: amountSchema,
    payerMemberId: z.string().min(1, 'Choose who paid.'),
    paidAt: z
      .date({ error: 'Choose when it was paid.' })
      .refine((d) => d.getTime() <= Date.now() + 5 * 60_000, {
        message: "The payment time can't be in the future.",
      }),
    participantMemberIds: z.array(z.string()),
    description: optionalText(LIMITS.descriptionMax, 'Description').optional(),
    note: optionalText(LIMITS.noteMax, 'Note'),
    externalReference: optionalText(LIMITS.referenceMax, 'Reference'),
  })
  .superRefine((value, ctx) => {
    if (value.category === 'other') {
      if (!value.description) {
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message: 'Describe what this expense was for.',
        });
      } else if (value.description.length < LIMITS.descriptionMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message: `Use at least ${LIMITS.descriptionMin} characters.`,
        });
      }
    }
    if (value.category === 'meralco' && !value.meralcoBilling) {
      ctx.addIssue({
        code: 'custom',
        path: ['meralcoBilling'],
        message: 'Choose prepaid or postpaid.',
      });
    }
    // Postpaid bills are always shared; "no split" only applies to prepaid turns.
    if (value.meralcoBilling === 'postpaid' && value.splitMode === 'none') {
      ctx.addIssue({
        code: 'custom',
        path: ['splitMode'],
        message: 'Postpaid bills are split between roommates.',
      });
    }
    if (value.splitMode === 'none') return;
    if (value.participantMemberIds.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['participantMemberIds'],
        message: 'Choose at least one person to split with.',
      });
      return;
    }
    if (!value.participantMemberIds.includes(value.payerMemberId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['participantMemberIds'],
        message: 'Include the person who paid in the split.',
      });
    }
  })
  .transform((value) => ({
    ...value,
    // With no split the payer is the only share, whatever was ticked.
    participantMemberIds:
      value.splitMode === 'none' ? [value.payerMemberId] : value.participantMemberIds,
    meralcoBilling: value.category === 'meralco' ? value.meralcoBilling : undefined,
    description: value.category === 'other' ? value.description : undefined,
  }));

export const settlementFormSchema = z
  .object({
    fromMemberId: z.string().min(1, 'Choose who paid.'),
    toMemberId: z.string().min(1, 'Choose who received the money.'),
    amount: amountSchema,
    method: z.enum(SETTLEMENT_METHODS),
    paidAt: z
      .date({ error: 'Choose when it was paid.' })
      .refine((d) => d.getTime() <= Date.now() + 5 * 60_000, {
        message: "The payment time can't be in the future.",
      }),
    note: optionalText(LIMITS.noteMax, 'Note'),
  })
  .superRefine((value, ctx) => {
    if (value.fromMemberId && value.fromMemberId === value.toMemberId) {
      ctx.addIssue({
        code: 'custom',
        path: ['toMemberId'],
        message: 'The sender and receiver must be different people.',
      });
    }
  });

export type ExpenseFormInput = z.input<typeof expenseFormSchema>;
export type ExpenseFormOutput = z.output<typeof expenseFormSchema>;
export type SettlementFormInput = z.input<typeof settlementFormSchema>;
export type SettlementFormOutput = z.output<typeof settlementFormSchema>;
export type SignInInput = z.input<typeof signInSchema>;
export type SignInOutput = z.output<typeof signInSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterOutput = z.output<typeof registerSchema>;
export type CreateRoomInput = z.input<typeof createRoomSchema>;
export type CreateRoomOutput = z.output<typeof createRoomSchema>;
export type JoinRoomInput = z.input<typeof joinRoomSchema>;
export type JoinRoomOutput = z.output<typeof joinRoomSchema>;

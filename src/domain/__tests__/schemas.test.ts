import {
  expenseFormSchema,
  joinRoomSchema,
  roomNameSchema,
  settlementFormSchema,
} from '../schemas';

const validExpense = {
  category: 'meralco' as const,
  meralcoBilling: 'prepaid' as const,
  splitMode: 'equal' as const,
  amount: '400',
  payerMemberId: 'alex',
  paidAt: new Date(Date.now() - 60_000),
  participantMemberIds: ['alex', 'bea', 'carlo', 'dana'],
  note: '  Before   the weekend ',
  externalReference: '',
};

describe('expenseFormSchema', () => {
  it('turns the amount into centavos and tidies text', () => {
    const result = expenseFormSchema.parse(validExpense);
    expect(result.amount).toBe(40000);
    expect(result.note).toBe('Before the weekend');
    expect(result.externalReference).toBeUndefined();
  });

  it.each([
    ['', 'Enter an amount.'],
    ['0', 'The amount must be more than ₱0.00.'],
    ['12.345', 'Use numbers with up to two decimal places.'],
    ['1000000.01', "The amount can't be more than ₱1,000,000.00."],
  ])('rejects amount %p', (amount, message) => {
    const result = expenseFormSchema.safeParse({ ...validExpense, amount });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it('requires a description for "other" and drops it for other categories', () => {
    const other = { ...validExpense, category: 'other' as const, meralcoBilling: undefined };
    const missing = expenseFormSchema.safeParse({ ...other, description: '   ' });
    expect(missing.success).toBe(false);
    expect(missing.error?.issues[0]?.path).toEqual(['description']);
    expect(expenseFormSchema.safeParse({ ...other, description: 'x' }).success).toBe(false);
    expect(expenseFormSchema.parse({ ...other, description: ' Dish  soap ' }).description).toBe(
      'Dish soap',
    );
    expect(expenseFormSchema.parse({ ...validExpense, description: 'Rice' }).description).toBe(
      undefined,
    );
  });

  it('requires the payer to be in the split', () => {
    const result = expenseFormSchema.safeParse({
      ...validExpense,
      participantMemberIds: ['bea', 'carlo'],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['participantMemberIds']);
  });

  it('rejects future payment times and long notes', () => {
    expect(
      expenseFormSchema.safeParse({ ...validExpense, paidAt: new Date(Date.now() + 3600_000) })
        .success,
    ).toBe(false);
    expect(expenseFormSchema.safeParse({ ...validExpense, note: 'x'.repeat(201) }).success).toBe(
      false,
    );
  });
});

describe('Meralco billing and sharing', () => {
  it('requires prepaid or postpaid for Meralco', () => {
    const result = expenseFormSchema.safeParse({ ...validExpense, meralcoBilling: undefined });
    expect(result.error?.issues[0]?.path).toEqual(['meralcoBilling']);
  });

  it('makes the payer the only share when there is no split', () => {
    const result = expenseFormSchema.parse({
      ...validExpense,
      splitMode: 'none',
      participantMemberIds: [],
    });
    expect(result.participantMemberIds).toEqual(['alex']);
  });

  it('does not allow a postpaid bill without a split', () => {
    const result = expenseFormSchema.safeParse({
      ...validExpense,
      meralcoBilling: 'postpaid',
      splitMode: 'none',
    });
    expect(result.error?.issues[0]?.path).toEqual(['splitMode']);
  });

  it('drops the billing type for other categories', () => {
    const result = expenseFormSchema.parse({ ...validExpense, category: 'water' });
    expect(result.meralcoBilling).toBeUndefined();
  });
});

describe('settlementFormSchema', () => {
  const valid = {
    fromMemberId: 'bea',
    toMemberId: 'alex',
    amount: '100',
    method: 'gcash' as const,
    paidAt: new Date(),
    note: '',
  };

  it('accepts a valid settlement', () => {
    expect(settlementFormSchema.parse(valid).amount).toBe(10000);
  });

  it('rejects the same sender and receiver and non-positive amounts', () => {
    expect(settlementFormSchema.safeParse({ ...valid, toMemberId: 'bea' }).success).toBe(false);
    expect(settlementFormSchema.safeParse({ ...valid, amount: '0' }).success).toBe(false);
  });
});

describe('room rules', () => {
  it('trims room names and enforces 2–60 characters', () => {
    expect(roomNameSchema.parse('  Room   304 ')).toBe('Room 304');
    expect(roomNameSchema.safeParse(' a ').success).toBe(false);
    expect(roomNameSchema.safeParse('x'.repeat(61)).success).toBe(false);
  });

  it('normalizes join codes', () => {
    expect(joinRoomSchema.parse({ code: 'narra-3' }).code).toBe('NARRA3');
    expect(joinRoomSchema.parse({ code: ' acac 24 ' }).code).toBe('ACAC24');
    expect(joinRoomSchema.safeParse({ code: 'ABC' }).success).toBe(false);
    expect(joinRoomSchema.safeParse({ code: 'ABCDE0' }).success).toBe(false);
  });
});

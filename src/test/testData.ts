/**
 * Test-only replacement for the "@/data" module: a fresh, zero-latency mock backend.
 * Usage in a test file:
 *   jest.mock('@/data', () => jest.requireActual('@/test/testData').createTestDataModule());
 *   const backend = jest.requireMock('@/data').__backend;
 */
export function createTestDataModule() {
  const contracts = jest.requireActual('@/data/contracts');
  const { createMockBackend } = jest.requireActual('@/data/mock/mockBackend');
  const backend = createMockBackend({ latency: { min: 0, max: 0 } });
  const r = backend.repositories;
  return {
    ...contracts,
    repositories: r,
    authRepository: r.auth,
    roomRepository: r.rooms,
    expenseRepository: r.expenses,
    settlementRepository: r.settlements,
    balanceRepository: r.balances,
    activityRepository: r.activity,
    dataDevTools: backend.devTools,
    isDemoData: true,
    __backend: backend,
  };
}

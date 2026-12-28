/** Bump when persisted wire formats or required fields change. */
export const CONTRACTS_VERSION = '0.1.1' as const;

export type ContractsVersion = typeof CONTRACTS_VERSION;

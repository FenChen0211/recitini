import type { ContractsVersion } from './version.js';

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly contractsVersion: ContractsVersion;
  readonly details?: Readonly<Record<string, string>>;
}

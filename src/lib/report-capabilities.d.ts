export interface PaidCapability {
  id: string;
  paid_available: boolean;
  label: string;
  promise: string;
}

export const PAID_CAPABILITIES: Readonly<Record<string, PaidCapability>>;
export const FREE_PAID_CAPABILITY_MAP: Readonly<Record<string, string>>;
export function paidCapability(id: string): PaidCapability | null;
export function isPaidCapabilityAvailable(id: string): boolean;

// No backend configured — sync is a no-op stub.
// Returning shapes that match what store.ts expects.

export async function syncPush(_args?: any): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: "Sync disabled (no backend)" };
}

export async function syncPull(_args?: any): Promise<{
  success: boolean;
  data?: {
    accounts: any[];
    transactions: any[];
    receipts: any[];
    debts: any[];
    inventory: any[];
    customers: any[];
  };
  error?: string;
}> {
  return { success: false, error: "Sync disabled (no backend)" };
}

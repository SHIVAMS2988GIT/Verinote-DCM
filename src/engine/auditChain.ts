import type { AuditEventRecord, UserRole } from '../types/verinote';

export async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback for Node test environments without subtle if needed
  const { createHash } = await import('crypto');
  return createHash('sha256').update(input).digest('hex');
}

export function buildCanonicalPayload(event: Omit<AuditEventRecord, 'entry_hash'>): string {
  return JSON.stringify({
    event_id: event.event_id,
    action: event.action,
    actor: event.actor,
    role: event.role,
    source_ref: event.source_ref,
    before_value: event.before_value,
    after_value: event.after_value,
    reason: event.reason,
    timestamp_ist: event.timestamp_ist,
    version: event.version,
    prev_hash: event.prev_hash,
  });
}

export async function appendAuditEvent(
  ledger: AuditEventRecord[],
  params: {
    action: string;
    actor: string;
    role: UserRole;
    source_ref: string;
    before_value: string;
    after_value: string;
    reason: string;
    version: string;
    timestamp_ist?: string;
  }
): Promise<AuditEventRecord[]> {
  const prevHash = ledger.length > 0 ? ledger[ledger.length - 1].entry_hash : '0'.repeat(64);
  const seq = String(ledger.length + 1).padStart(4, '0');
  const eventBase: Omit<AuditEventRecord, 'entry_hash'> = {
    event_id: `AUD-20261211-${seq}`,
    action: params.action,
    actor: params.actor,
    role: params.role,
    source_ref: params.source_ref,
    before_value: params.before_value,
    after_value: params.after_value,
    reason: params.reason,
    timestamp_ist: params.timestamp_ist ?? new Date().toISOString(),
    version: params.version,
    prev_hash: prevHash,
  };
  const entryHash = await sha256Hex(buildCanonicalPayload(eventBase));
  return [...ledger, { ...eventBase, entry_hash: entryHash }];
}

export async function verifyAuditChain(
  ledger: AuditEventRecord[]
): Promise<{ valid: boolean; brokenAtIndex: number | null }> {
  for (let i = 0; i < ledger.length; i++) {
    const item = ledger[i];
    const expectedPrev = i === 0 ? '0'.repeat(64) : ledger[i - 1].entry_hash;
    if (item.prev_hash !== expectedPrev) {
      return { valid: false, brokenAtIndex: i };
    }
    const { entry_hash, ...rest } = item;
    const recomputed = await sha256Hex(buildCanonicalPayload(rest));
    if (recomputed !== entry_hash) {
      return { valid: false, brokenAtIndex: i };
    }
  }
  return { valid: true, brokenAtIndex: null };
}

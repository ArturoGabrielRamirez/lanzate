'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { getCashShiftForCloseAction } from '@/features/cash-registers/actions/get-cash-shift-for-close.action';
import type {
  ForeignCashShiftForCloseStatus,
  GetMyCashShiftResult,
  UseForeignCashShiftForCloseResult,
} from '@/features/cash-registers/types/cash-registers.types';

/**
 * Use Foreign Cash Shift For Close (stage 13)
 *
 * Someone else's open shift, read by id (`getCashShiftForCloseAction`), for
 * the close dialog on the cash-registers screen. Loads once on mount; the
 * dialog's own `refresh` calls go through here too.
 *
 * A reload that fails after the first one (the shift was closed elsewhere, or
 * by this very dialog) keeps the last answer but without the shift: the
 * dialog keeps its snapshot for step 5, and the checklist stops showing a
 * shift that isn't open anymore. Answers that arrive after a newer request
 * are dropped.
 */
export function useForeignCashShiftForClose(shiftId: string): UseForeignCashShiftForCloseResult {
  const [status, setStatus] = useState<ForeignCashShiftForCloseStatus>('loading');
  const [data, setData] = useState<GetMyCashShiftResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestRef = useRef(0);

  const refresh = useCallback(async (): Promise<GetMyCashShiftResult | null> => {
    const requestId = ++requestRef.current;
    let result: Awaited<ReturnType<typeof getCashShiftForCloseAction>> | null = null;
    try {
      result = await getCashShiftForCloseAction(shiftId);
    } catch {
      result = null;
    }
    if (requestId !== requestRef.current) return null;

    const payload = result && !result.hasError ? result.payload : null;
    if (payload) {
      setData(payload);
      setStatus('ready');
      return payload;
    }
    setErrorMessage(result?.message ?? null);
    setData((prev) => (prev ? { ...prev, shift: null } : prev));
    setStatus((prev) => (prev === 'loading' ? 'error' : prev));
    return null;
  }, [shiftId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, data, shift: data?.shift ?? null, refresh, errorMessage };
}

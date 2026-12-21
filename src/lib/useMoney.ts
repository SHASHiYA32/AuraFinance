import { useCallback } from 'react';
import { useData } from '../store/data';
import { formatMoney, type FmtOptions } from './money';

/** Currency formatter bound to the user's settings (currency + hide-balances). */
export function useMoney() {
  const currency = useData((s) => s.settings.currency);
  const hide = useData((s) => s.settings.hideBalances);
  const fmt = useCallback(
    (minor: number, o: Partial<FmtOptions> & { ignoreHide?: boolean } = {}) =>
      formatMoney(minor, { currency, hide: o.ignoreHide ? false : hide, ...o }),
    [currency, hide],
  );
  return { fmt, currency, hide };
}

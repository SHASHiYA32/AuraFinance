import React, { useState } from 'react';
import { View } from 'react-native';
import { pickCsvText } from '../../lib/pickCsv';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card } from '../../ui/Card';
import { Button } from '../../ui/Button';
import { Reveal } from '../../ui/motion';
import { Pill } from '../../ui/bits';
import { confirm, notify } from '../../ui/Dialog';
import { ScreenHeader } from '../../components/common';
import { useData } from '../../store/data';
import { useAuth } from '../../store/auth';
import { useCloud } from '../../store/cloud';
import { parseCsv } from '../../lib/csv';
import { scrubSensitive } from '../../lib/cardSafe';
import { fromDay, toDay } from '../../lib/dates';
import { parseAmount } from '../../lib/money';
import { shareCsv, transactionRows } from '../../lib/exporter';
import { requirePro } from '../../lib/gate';
import type { Tx } from '../../store/types';

const normDate = (s: string): string | null => {
  const t = s.trim();
  let m = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : toDay(d);
};

export default function DataScreen() {
  const { c } = useTheme();
  const isPro = useCloud((s) => s.isPro);
  const [busy, setBusy] = useState<null | 'export' | 'import'>(null);

  const doExport = async () => {
    if (!(await requirePro('Exporting your data as CSV'))) return;
    const { transactions, categories, methods } = useData.getState();
    if (!transactions.length) return void notify({ tone: 'info', icon: 'inbox', title: 'Nothing to export', message: 'Add some transactions first.' });
    setBusy('export');
    const r = await shareCsv('AuraFinance', transactionRows(transactions, categories, methods));
    setBusy(null);
    if (r === 'unavailable') void notify({ tone: 'warning', title: 'Sharing unavailable', message: 'This device cannot share files.' });
    if (r === 'error') void notify({ tone: 'danger', title: 'Export failed', message: 'Something went wrong while creating the file.' });
  };

  const doImport = async () => {
    setBusy('import');
    try {
      const text = await pickCsvText();
      if (text == null) return;
      const rows = parseCsv(text);
      if (rows.length < 2) return void notify({ tone: 'info', title: 'Empty file', message: 'No rows were found in that CSV.' });
      const head = rows[0].map((h) => h.trim().toLowerCase());
      const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h.includes(n)));
      const iDate = col('date');
      const iAmount = col('amount', 'value');
      const iType = col('type', 'kind');
      const iCat = col('categor');
      const iMeth = col('method', 'payment', 'account');
      const iMerch = col('merchant', 'payee', 'description', 'name');
      const iNote = col('note', 'memo');
      if (iDate < 0 || iAmount < 0) return void notify({ tone: 'warning', title: 'Unrecognised format', message: 'The CSV needs at least Date and Amount columns.' });

      const { categories, methods, addManyTx } = useData.getState();
      const find = <T extends { id: string; name: string }>(list: T[], name: string, fallback: string) => list.find((x) => x.name.toLowerCase() === name.trim().toLowerCase())?.id ?? fallback;
      const out: Omit<Tx, 'id' | 'createdAt'>[] = [];
      let skipped = 0;
      for (const r of rows.slice(1)) {
        const date = normDate(r[iDate] ?? '');
        const minor = parseAmount((r[iAmount] ?? '').trim().replace('-', ''));
        if (!date || minor <= 0 || fromDay(date) > new Date()) {
          skipped++;
          continue;
        }
        const typeText = iType >= 0 ? (r[iType] ?? '').toLowerCase() : '';
        const kind: Tx['kind'] = typeText.includes('inc') || typeText.includes('credit') ? 'income' : 'expense';
        const pool = categories.filter((x) => x.kind === kind);
        out.push({
          kind,
          amount: minor,
          date,
          categoryId: find(pool, iCat >= 0 ? r[iCat] ?? '' : '', kind === 'income' ? 'other-in' : 'other'),
          methodId: find(methods, iMeth >= 0 ? r[iMeth] ?? '' : '', 'cash'),
          merchant: scrubSensitive(iMerch >= 0 ? r[iMerch] ?? '' : ''),
          note: scrubSensitive(iNote >= 0 ? r[iNote] ?? '' : ''),
          source: 'csv',
        });
      }
      if (!out.length) return void notify({ tone: 'info', title: 'Nothing to import', message: `${skipped} rows could not be read.` });
      const ok = await confirm({
        tone: 'info',
        icon: 'download',
        title: 'Import transactions?',
        message: `${out.length} transactions will be added${skipped ? ` (${skipped} skipped)` : ''}. Card numbers found in text are removed.`,
        confirmLabel: 'Import',
      });
      if (ok) {
        addManyTx(out);
        void notify({ tone: 'success', title: 'Done', message: `${out.length} transactions imported.` });
      }
    } catch {
      void notify({ tone: 'danger', title: 'Import failed', message: 'That file could not be read.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Reveal i={0}>
        <ScreenHeader title="Import & export" subtitle="Move your data in and out with CSV." back />
      </Reveal>
      <Reveal i={1}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T v="heading">Export</T>
            {isPro ? null : <Pill tone="good" icon="lock" label="Pro" />}
          </View>
          <T v="body" tone="soft">
            Download every transaction as a CSV you can open in Excel or Google Sheets.
          </T>
          <Button label="Export CSV" icon={isPro ? 'upload' : 'lock'} loading={busy === 'export'} onPress={() => void doExport()} />
        </Card>
      </Reveal>
      <Reveal i={2}>
        <Card style={{ gap: 12 }}>
          <T v="heading">Import</T>
          <T v="body" tone="soft">
            Bring in a CSV from your bank or another app. Columns needed: Date and Amount. Optional: Type, Category, Payment method, Merchant, Note.
          </T>
          <Button label="Choose CSV file" icon="download" variant="soft" loading={busy === 'import'} onPress={() => void doImport()} />
        </Card>
      </Reveal>
      <Reveal i={3}>
        <View style={{ gap: 8 }}>
          <Pill tone="good" icon="shield" label="Card numbers and CVVs are stripped on import" />
          <T v="caption" tone="mute">
            Exports are plain text. Share them only with people and apps you trust.
          </T>
        </View>
      </Reveal>
    </Screen>
  );
}

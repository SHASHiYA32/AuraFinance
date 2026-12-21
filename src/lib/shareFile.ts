import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useAuth } from '../store/auth';

export type ShareResult = 'shared' | 'unavailable' | 'error';

/** Writes a temporary CSV, opens the share sheet, then deletes the plain-text copy. */
export async function shareCsvFile(fileName: string, csv: string): Promise<ShareResult> {
  try {
    const file = new File(Paths.cache, fileName);
    if (file.exists) file.delete();
    file.create();
    file.write(csv);
    if (!(await Sharing.isAvailableAsync())) {
      file.delete();
      return 'unavailable';
    }
    useAuth.getState().suppressLock();
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Export', UTI: 'public.comma-separated-values-text' });
    try {
      if (file.exists) file.delete();
    } catch {
      // best effort
    }
    return 'shared';
  } catch {
    return 'error';
  }
}

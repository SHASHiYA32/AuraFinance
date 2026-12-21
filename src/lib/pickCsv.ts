import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useAuth } from '../store/auth';

/** Lets the user choose a CSV and returns its text (null if cancelled). */
export async function pickCsvText(): Promise<string | null> {
  useAuth.getState().suppressLock();
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/csv', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  const f = new File(res.assets[0].uri);
  const text = await f.text();
  try {
    f.delete();
  } catch {
    // picker copy in cache; best effort
  }
  return text;
}

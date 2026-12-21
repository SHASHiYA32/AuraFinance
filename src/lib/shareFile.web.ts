export type ShareResult = 'shared' | 'unavailable' | 'error';

/** Web: use the iOS/Android share sheet when it can take files, otherwise download the CSV. */
export async function shareCsvFile(fileName: string, csv: string): Promise<ShareResult> {
  try {
    const file = new File([csv], fileName, { type: 'text/csv' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: 'AuraFinance export' });
        return 'shared';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'shared'; // user closed the sheet
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'shared';
  } catch {
    return 'error';
  }
}

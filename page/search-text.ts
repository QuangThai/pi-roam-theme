// Pasted text and stored names may spell the same accented letter with different code points.
export const fold = (text: string) => text.normalize("NFC").toLowerCase();

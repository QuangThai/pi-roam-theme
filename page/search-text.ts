// Pasted text and stored names may spell the same accented letter with different code points.
// ASCII cells already have NFC form.
export const fold = (text: string) => (/[\u0080-\uffff]/.test(text) ? text.normalize("NFC") : text).toLowerCase();

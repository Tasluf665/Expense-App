// Native (Android/iOS): render HTML to a PDF file and open the share sheet so the user
// can save it to Files/Drive or send it. Web uses pdfExport.web.js instead.
import { Platform } from 'react-native';

export async function exportPdf(html, fileName) {
    let Print, Sharing;
    try {
        // Loaded lazily so an older dev build without these native modules doesn't crash on startup
        Print = await import('expo-print');
        Sharing = await import('expo-sharing');
    } catch (e) {
        throw new Error('PDF export needs a rebuilt app (run "npx expo run:android" or a new EAS build).');
    }

    const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 }); // A4 in points

    // Give the file a readable name (falls back to the generated name if this fails)
    let shareUri = uri;
    try {
        const FileSystem = await import('expo-file-system/legacy');
        const target = `${FileSystem.cacheDirectory}${fileName}`;
        await FileSystem.deleteAsync(target, { idempotent: true });
        await FileSystem.moveAsync({ from: uri, to: target });
        shareUri = target;
    } catch (e) {
        console.warn('Could not rename PDF, sharing with default name', e);
    }

    if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(shareUri, {
            mimeType: 'application/pdf',
            UTI: 'com.adobe.pdf',
            dialogTitle: Platform.OS === 'android' ? 'Save or share your statement' : undefined,
        });
    } else {
        await Print.printAsync({ uri: shareUri });
    }
    return shareUri;
}

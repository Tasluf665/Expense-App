// Native (Android/iOS): render HTML to a PDF file and open the share sheet so the user
// can save it to Files/Drive or send it. Web uses pdfExport.web.js instead.
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

export const PDF_REBUILD_MESSAGE =
    'This version of the app was built before PDF export was added. ' +
    'Rebuild the app (npx expo run:android, or a new EAS development build) to enable it.';

/** True when the installed app contains the native print/share modules. */
export function isPdfExportAvailable() {
    return !!requireOptionalNativeModule('ExpoPrint') && !!requireOptionalNativeModule('ExpoSharing');
}

export async function exportPdf(html, fileName) {
    // Check before importing: importing expo-print in an app without its native code throws
    if (!isPdfExportAvailable()) {
        throw new Error(PDF_REBUILD_MESSAGE);
    }
    const Print = await import('expo-print');
    const Sharing = await import('expo-sharing');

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

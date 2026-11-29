// Web: open the statement in a hidden frame and show the browser's print dialog,
// where "Save as PDF" downloads it. The suggested file name comes from the page title,
// so it is set to the statement's file name while the dialog is open.
export const PDF_REBUILD_MESSAGE = '';
export const isPdfExportAvailable = () => true;

export async function exportPdf(html, fileName = 'SpendWise.pdf') {
    const title = fileName.replace(/\.pdf$/i, '');
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    doc.title = title;
    await new Promise((resolve) => setTimeout(resolve, 300));

    const previousTitle = document.title;
    document.title = title;
    try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
    } finally {
        // print() blocks until the dialog closes in most browsers; restore shortly after for the rest
        setTimeout(() => { document.title = previousTitle; }, 1000);
        setTimeout(() => frame.remove(), 60000);
    }
}

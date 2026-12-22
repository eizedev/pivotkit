/*
 * The parser of a sheet, read-excel-file, behind an object: the tests replace `readSheet` to see what
 * reaches it (reader.test.js, the used range); nothing else does.
 */

// The entry without workers: the reader hands it a ZIP without compression, so there is nothing to
// unzip in one. Its own `readSheet` would add its schema parser to the bundle, about 3 KiB unused.
import readXlsxFile from "read-excel-file/universal-single-thread";

export const parser = {
    /**
     * The rows of one sheet.
     * @param {ArrayBuffer} workbook
     * @param {string} sheet
     */
    async readSheet(workbook, sheet) {
        // `sheets` is what its own readSheet passes; its types leave it out. Without it, it would look for
        // the parts of the other sheets, which are not in this ZIP
        const options = /** @type {Parameters<typeof readXlsxFile>[1]} */ ({ sheets: [sheet] });
        const [{ data }] = await readXlsxFile(workbook, options);
        return data;
    }
};

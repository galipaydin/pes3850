export function columnIndexToLetter(index: number): string {
  let letter = "";
  let temp = index;
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

export function letterToColumnIndex(letter: string): number {
  let column = 0;
  const upper = letter.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    column += (upper.charCodeAt(i) - 64) * Math.pow(26, upper.length - i - 1);
  }
  return column - 1;
}

export function getCellAddress(row: number, col: number): string {
  return `${columnIndexToLetter(col)}${row + 1}`;
}

export function parseCellAddress(address: string): { row: number; col: number } | null {
  const match = address.trim().toUpperCase().match(/^([A-Z]+)([0-9]+)$/);
  if (!match) return null;
  const colLetter = match[1];
  const rowNumber = parseInt(match[2], 10);
  if (isNaN(rowNumber) || rowNumber <= 0) return null;
  return {
    row: rowNumber - 1,
    col: letterToColumnIndex(colLetter),
  };
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function isNumeric(val: unknown): boolean {
  if (val === null || val === undefined || val === "") return false;
  return !isNaN(Number(val));
}


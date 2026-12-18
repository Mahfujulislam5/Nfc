/**
 * Pure zero-dependency ISO/IEC 18004 QR Code generator (Byte mode, ECC Level M, Versions 1–10).
 * Produces a genuine scannable boolean matrix and clean crisp SVG path markup.
 */

interface VersionSpec {
  version: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: number[]; // data codeword count for each RS block
  alignment: number[];
}

const VERSION_SPECS_M: VersionSpec[] = [
  { version: 1, dataCodewords: 16, ecPerBlock: 10, blocks: [16], alignment: [] },
  { version: 2, dataCodewords: 28, ecPerBlock: 16, blocks: [28], alignment: [6, 18] },
  { version: 3, dataCodewords: 44, ecPerBlock: 26, blocks: [44], alignment: [6, 22] },
  { version: 4, dataCodewords: 64, ecPerBlock: 18, blocks: [32, 32], alignment: [6, 26] },
  { version: 5, dataCodewords: 86, ecPerBlock: 24, blocks: [43, 43], alignment: [6, 30] },
  { version: 6, dataCodewords: 108, ecPerBlock: 16, blocks: [27, 27, 27, 27], alignment: [6, 34] },
  { version: 7, dataCodewords: 124, ecPerBlock: 18, blocks: [31, 31, 31, 31], alignment: [6, 22, 38] },
  { version: 8, dataCodewords: 154, ecPerBlock: 22, blocks: [38, 38, 39, 39], alignment: [6, 24, 42] },
  { version: 9, dataCodewords: 182, ecPerBlock: 22, blocks: [36, 36, 36, 37, 37], alignment: [6, 26, 46] },
  { version: 10, dataCodewords: 216, ecPerBlock: 26, blocks: [43, 43, 43, 43, 44], alignment: [6, 28, 50] },
];

// GF(256) log/exp tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function polyMul(p: number[], q: number[]): number[] {
  const res = new Array(p.length + q.length - 1).fill(0);
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      res[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return res;
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    poly = polyMul(poly, [1, GF_EXP[i]]);
  }
  return poly;
}

function rsComputeEc(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const msg = data.slice().concat(new Array(ecLen).fill(0));
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

function encodeUtf8Bytes(text: string): number[] {
  const encoder = new TextEncoder();
  return Array.from(encoder.encode(text));
}

function pickVersion(byteLength: number): VersionSpec {
  for (const spec of VERSION_SPECS_M) {
    const charCountBits = spec.version <= 9 ? 8 : 16;
    const neededBits = 4 + charCountBits + byteLength * 8;
    if (neededBits <= spec.dataCodewords * 8) {
      return spec;
    }
  }
  throw new Error('URL or text is too long for QR code generation (max ~213 bytes).');
}

function buildCodewords(bytes: number[], spec: VersionSpec): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode indicator for Byte mode: 0100
  pushBits(0b0100, 4);
  // Character count indicator
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  // Data bytes
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.dataCodewords * 8;
  // Terminator (up to 4 zero bits)
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  // Byte alignment
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    dataCodewords.push(byte);
  }

  // Pad bytes alternating 0xEC and 0x11
  let padToggle = true;
  while (dataCodewords.length < spec.dataCodewords) {
    dataCodewords.push(padToggle ? 0xec : 0x11);
    padToggle = !padToggle;
  }

  // Split into RS blocks and compute EC
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const blockLen of spec.blocks) {
    const block = dataCodewords.slice(offset, offset + blockLen);
    offset += blockLen;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, spec.ecPerBlock));
  }

  // Interleave data blocks
  const interleaved: number[] = [];
  const maxDataBlockLen = Math.max(...spec.blocks);
  for (let i = 0; i < maxDataBlockLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) interleaved.push(block[i]);
    }
  }
  // Interleave EC blocks
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of ecBlocks) {
      interleaved.push(block[i]);
    }
  }

  return interleaved;
}

function getFormatBits(mask: number): number {
  // Error correction level M = 00
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= poly << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function getVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= poly << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function applyMaskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function penaltyScore(modules: boolean[][]): number {
  const n = modules.length;
  let penalty = 0;

  // Rule 1: consecutive modules in rows and columns
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (modules[r][c] === modules[r][c - 1]) {
        run++;
      } else {
        if (run >= 5) penalty += run - 2;
        run = 1;
      }
    }
    if (run >= 5) penalty += run - 2;
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (modules[r][c] === modules[r - 1][c]) {
        run++;
      } else {
        if (run >= 5) penalty += run - 2;
        run = 1;
      }
    }
    if (run >= 5) penalty += run - 2;
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 3: finder-like patterns
  const matchPattern = (arr: boolean[], start: number) => {
    const p1 = [true, false, true, true, true, false, true, false, false, false, false];
    const p2 = [false, false, false, false, true, false, true, true, true, false, true];
    let m1 = true;
    let m2 = true;
    for (let i = 0; i < 11; i++) {
      if (arr[start + i] !== p1[i]) m1 = false;
      if (arr[start + i] !== p2[i]) m2 = false;
      if (!m1 && !m2) return false;
    }
    return true;
  };
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - 11; c++) {
      if (matchPattern(modules[r], c)) penalty += 40;
    }
  }
  for (let c = 0; c < n; c++) {
    const col: boolean[] = [];
    for (let r = 0; r < n; r++) col.push(modules[r][c]);
    for (let r = 0; r <= n - 11; r++) {
      if (matchPattern(col, r)) penalty += 40;
    }
  }

  // Rule 4: dark module balance
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modules[r][c]) dark++;
    }
  }
  const percent = (dark * 100) / (n * n);
  const k = Math.abs(Math.floor(percent / 5) * 5 - 50) / 5;
  penalty += k * 10;

  return penalty;
}

function buildMatrix(text: string): boolean[][] {
  const bytes = encodeUtf8Bytes(text);
  const spec = pickVersion(bytes.length);
  const codewords = buildCodewords(bytes, spec);
  const size = 17 + spec.version * 4;

  const base: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));

  const setModule = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      base[r][c] = val;
      reserved[r][c] = true;
    }
  };

  // Finder patterns + separators
  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6);
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setModule(r, c, inOuter || inInner);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  const aligns = spec.alignment;
  for (let i = 0; i < aligns.length; i++) {
    for (let j = 0; j < aligns.length; j++) {
      const cy = aligns[i];
      const cx = aligns[j];
      const isCorner =
        (i === 0 && j === 0) ||
        (i === 0 && j === aligns.length - 1) ||
        (i === aligns.length - 1 && j === 0);
      if (isCorner) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(cy + dr, cx + dc, isDark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const val = i % 2 === 0;
    if (!reserved[6][i]) setModule(6, i, val);
    if (!reserved[i][6]) setModule(i, 6, val);
  }

  // Dark module
  setModule(size - 8, 8, true);

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    if (i < 7) reserved[size - 1 - i][8] = true;
  }

  // Version info for version >= 7
  if (spec.version >= 7) {
    const vBits = getVersionBits(spec.version);
    for (let i = 0; i < 18; i++) {
      const bit = ((vBits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = i % 3;
      setModule(a, size - 11 + b, bit);
      setModule(size - 11 + b, a, bit);
    }
  }

  // Place data bits in zig-zag columns
  const totalBits: number[] = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) totalBits.push((cw >>> i) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (!reserved[r][c]) {
          base[r][c] = bitIdx < totalBits.length ? totalBits[bitIdx] === 1 : false;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  const writeFormatInfo = (grid: boolean[][], mask: number) => {
    const fBits = getFormatBits(mask);
    // Around top-left
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      const bit = ((fBits >>> (14 - i)) & 1) === 1;
      grid[coords1[i][0]][coords1[i][1]] = bit;
    }
    // Split bottom-left & top-right
    for (let i = 0; i < 7; i++) {
      grid[size - 1 - i][8] = ((fBits >>> (14 - i)) & 1) === 1;
    }
    for (let i = 7; i < 15; i++) {
      grid[8][size - 15 + i] = ((fBits >>> (14 - i)) & 1) === 1;
    }
  };

  let bestGrid = base;
  let bestPenalty = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.map((row) => row.slice());
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r][c] && applyMaskBit(mask, r, c)) {
          candidate[r][c] = !candidate[r][c];
        }
      }
    }
    writeFormatInfo(candidate, mask);
    const score = penaltyScore(candidate);
    if (score < bestPenalty) {
      bestPenalty = score;
      bestGrid = candidate;
    }
  }

  return bestGrid;
}

export interface QrSvgData {
  viewBox: number;
  path: string;
  moduleCount: number;
}

export function generateQrData(value: string, quietZone = 3): QrSvgData {
  const safeValue = value.trim() || 'https://raju.bro.bd/';
  const matrix = buildMatrix(safeValue);
  const count = matrix.length;
  const viewBox = count + quietZone * 2;
  const parts: string[] = [];

  for (let r = 0; r < count; r++) {
    let c = 0;
    while (c < count) {
      if (matrix[r][c]) {
        const start = c;
        while (c < count && matrix[r][c]) c++;
        const len = c - start;
        parts.push(`M${start + quietZone} ${r + quietZone}h${len}v1h-${len}z`);
      } else {
        c++;
      }
    }
  }

  return {
    viewBox,
    path: parts.join(''),
    moduleCount: count,
  };
}

export function generateQrSvgMarkup(
  value: string,
  options?: { fg?: string; bg?: string; size?: number; quietZone?: number }
): string {
  const fg = options?.fg ?? '#050b12';
  const bg = options?.bg ?? '#ffffff';
  const size = options?.size ?? 320;
  const quietZone = options?.quietZone ?? 3;
  const { viewBox, path } = generateQrData(value, quietZone);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBox} ${viewBox}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${viewBox}" height="${viewBox}" fill="${bg}"/><path d="${path}" fill="${fg}"/></svg>`;
}

export function downloadQrSvg(value: string, filename = 'nfc-qr-code.svg'): void {
  const svg = generateQrSvgMarkup(value, { size: 512, fg: '#050b12', bg: '#ffffff', quietZone: 4 });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadQrPng(value: string, filename = 'nfc-qr-code.png', size = 1024): Promise<void> {
  return new Promise((resolve, reject) => {
    const svg = generateQrSvgMarkup(value, { size, fg: '#050b12', bg: '#ffffff', quietZone: 4 });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          reject(new Error('PNG export failed'));
          return;
        }
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(pngUrl);
        resolve();
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not rasterize QR SVG'));
    };
    img.src = url;
  });
}

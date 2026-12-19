import { Track, TrackMetadataUpdate } from '../types/music';

const MANAGED_ID3_FRAMES = new Set([
  'TIT2',
  'TPE1',
  'TALB',
  'TPE2',
  'TCON',
  'TYER',
  'TDRC',
  'TRCK',
  'APIC',
]);

const MANAGED_VORBIS_KEYS = new Set([
  'TITLE',
  'ARTIST',
  'ALBUM',
  'ALBUMARTIST',
  'GENRE',
  'DATE',
  'YEAR',
  'TRACKNUMBER',
]);

export function canWriteTagsToFormat(format: string, mimeType?: string): boolean {
  const fmt = (format || '').toUpperCase();
  if (fmt === 'MP3' || fmt === 'FLAC') return true;
  const mime = (mimeType || '').toLowerCase();
  return mime.includes('mpeg') || mime.includes('mp3') || mime.includes('flac');
}

export function canWriteTagsForTrack(track: Pick<Track, 'format' | 'mimeType' | 'fileName'>): boolean {
  if (canWriteTagsToFormat(track.format, track.mimeType)) return true;
  const lower = (track.fileName || '').toLowerCase();
  return lower.endsWith('.mp3') || lower.endsWith('.flac');
}

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function writeSynchsafeInt(value: number): Uint8Array {
  return new Uint8Array([
    (value >> 21) & 0x7f,
    (value >> 14) & 0x7f,
    (value >> 7) & 0x7f,
    value & 0x7f,
  ]);
}

function writeUint32BE(value: number): Uint8Array {
  return new Uint8Array([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function writeUint32LE(value: number): Uint8Array {
  return new Uint8Array([
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 24) & 0xff,
  ]);
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) |
    (bytes[offset + 1] << 16) |
    (bytes[offset + 2] << 8) |
    bytes[offset + 3]
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    ((bytes[offset + 3] << 24) >>> 0)
  );
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function encodeAscii(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0x7f;
  }
  return out;
}

function encodeUtf16LeWithBom(str: string): Uint8Array {
  const out = new Uint8Array(2 + str.length * 2);
  out[0] = 0xff;
  out[1] = 0xfe;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    out[2 + i * 2] = code & 0xff;
    out[2 + i * 2 + 1] = (code >> 8) & 0xff;
  }
  return out;
}

function decodeDataUrlImage(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return null;
  const header = dataUrl.slice(5, commaIdx);
  const base64Part = dataUrl.slice(commaIdx + 1);
  if (!header.includes(';base64') || !base64Part) return null;
  const mime = header.split(';')[0].trim() || 'image/jpeg';
  try {
    const binary = atob(base64Part);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.length > 0 ? { mime, bytes } : null;
  } catch {
    return null;
  }
}

function buildId3v23Frame(frameId: string, payload: Uint8Array, flags?: Uint8Array): Uint8Array {
  const header = new Uint8Array(10);
  header.set(encodeAscii(frameId.slice(0, 4)), 0);
  header.set(writeUint32BE(payload.length), 4);
  if (flags && flags.length === 2) {
    header.set(flags, 8);
  }
  return concatBytes([header, payload]);
}

function buildId3TextFrame(frameId: string, value: string): Uint8Array | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Encoding 0x01 = UTF-16 with BOM (best compatibility across Android/Windows/macOS/car players)
  const payload = concatBytes([new Uint8Array([0x01]), encodeUtf16LeWithBom(trimmed)]);
  return buildId3v23Frame(frameId, payload);
}

function buildId3ApicFrame(image: { mime: string; bytes: Uint8Array }): Uint8Array {
  const mimeBytes = encodeAscii(image.mime);
  // [encoding=0x00 latin1][mime][0x00][picType=0x03 front cover][description=empty 0x00][imageBytes]
  const payload = concatBytes([
    new Uint8Array([0x00]),
    mimeBytes,
    new Uint8Array([0x00, 0x03, 0x00]),
    image.bytes,
  ]);
  return buildId3v23Frame('APIC', payload);
}

function extractPreservedId3Frames(bytes: Uint8Array): {
  audioOffset: number;
  preservedFrames: Uint8Array[];
} {
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return { audioOffset: 0, preservedFrames: [] };
  }

  const version = bytes[3];
  const flags = bytes[5];
  const tagSize = readSynchsafeInt(bytes, 6);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);
  const preservedFrames: Uint8Array[] = [];

  if (version === 3 || version === 4) {
    let pos = 10;
    if ((flags & 0x40) !== 0 && pos + 4 <= tagEnd) {
      const extSize = version === 4 ? readSynchsafeInt(bytes, pos) : readUint32BE(bytes, pos);
      pos += version === 4 ? extSize : 4 + extSize;
    }

    while (pos + 10 <= tagEnd) {
      if (bytes[pos] === 0) break;
      const frameId = String.fromCharCode(
        bytes[pos],
        bytes[pos + 1],
        bytes[pos + 2],
        bytes[pos + 3]
      );
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
      const frameSize =
        version === 4 ? readSynchsafeInt(bytes, pos + 4) : readUint32BE(bytes, pos + 4);
      const frameFlags = bytes.subarray(pos + 8, pos + 10);
      pos += 10;
      if (frameSize <= 0 || pos + frameSize > tagEnd) break;
      const payload = bytes.subarray(pos, pos + frameSize);
      pos += frameSize;

      if (!MANAGED_ID3_FRAMES.has(frameId)) {
        preservedFrames.push(buildId3v23Frame(frameId, payload, frameFlags));
      }
    }
  }

  return { audioOffset: tagEnd, preservedFrames };
}

function writeMp3Tags(sourceBytes: Uint8Array, update: TrackMetadataUpdate): Uint8Array {
  const { audioOffset, preservedFrames } = extractPreservedId3Frames(sourceBytes);
  const frames: Uint8Array[] = [];

  const titleFrame = buildId3TextFrame('TIT2', update.title);
  if (titleFrame) frames.push(titleFrame);
  const artistFrame = buildId3TextFrame('TPE1', update.artist);
  if (artistFrame) frames.push(artistFrame);
  const albumFrame = buildId3TextFrame('TALB', update.album);
  if (albumFrame) frames.push(albumFrame);
  const albumArtistFrame = buildId3TextFrame('TPE2', update.albumArtist);
  if (albumArtistFrame) frames.push(albumArtistFrame);
  const genreFrame = buildId3TextFrame('TCON', update.genre);
  if (genreFrame) frames.push(genreFrame);
  if (update.year && update.year.trim()) {
    const yearFrame = buildId3TextFrame('TYER', update.year.trim().slice(0, 4));
    if (yearFrame) frames.push(yearFrame);
  }
  if (Number.isFinite(update.trackNumber) && update.trackNumber > 0) {
    const trackFrame = buildId3TextFrame('TRCK', String(Math.round(update.trackNumber)));
    if (trackFrame) frames.push(trackFrame);
  }
  if (update.coverArt) {
    const image = decodeDataUrlImage(update.coverArt);
    if (image) {
      frames.push(buildId3ApicFrame(image));
    }
  }

  frames.push(...preservedFrames);

  const body = concatBytes(frames);
  const header = new Uint8Array(10);
  header[0] = 0x49; // I
  header[1] = 0x44; // D
  header[2] = 0x33; // 3
  header[3] = 0x03; // v2.3
  header[4] = 0x00;
  header[5] = 0x00;
  header.set(writeSynchsafeInt(body.length), 6);

  return concatBytes([header, body, sourceBytes.subarray(audioOffset)]);
}

function buildFlacBlockHeader(blockType: number, length: number, isLast: boolean): Uint8Array {
  return new Uint8Array([
    (isLast ? 0x80 : 0x00) | (blockType & 0x7f),
    (length >>> 16) & 0xff,
    (length >>> 8) & 0xff,
    length & 0xff,
  ]);
}

function buildFlacVorbisCommentPayload(
  vendor: Uint8Array,
  comments: string[]
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [
    writeUint32LE(vendor.length),
    vendor,
    writeUint32LE(comments.length),
  ];
  for (const comment of comments) {
    const encoded = encoder.encode(comment);
    chunks.push(writeUint32LE(encoded.length), encoded);
  }
  return concatBytes(chunks);
}

function buildFlacPicturePayload(image: { mime: string; bytes: Uint8Array }): Uint8Array {
  const mimeBytes = encodeAscii(image.mime);
  return concatBytes([
    writeUint32BE(3), // Picture type: Cover (front)
    writeUint32BE(mimeBytes.length),
    mimeBytes,
    writeUint32BE(0), // Description length
    writeUint32BE(0), // Width
    writeUint32BE(0), // Height
    writeUint32BE(0), // Color depth
    writeUint32BE(0), // Number of colors
    writeUint32BE(image.bytes.length),
    image.bytes,
  ]);
}

function writeFlacTags(sourceBytes: Uint8Array, update: TrackMetadataUpdate): Uint8Array | null {
  if (
    sourceBytes.length < 8 ||
    sourceBytes[0] !== 0x66 ||
    sourceBytes[1] !== 0x4c ||
    sourceBytes[2] !== 0x61 ||
    sourceBytes[3] !== 0x43
  ) {
    return null;
  }

  let pos = 4;
  let isLast = false;
  const decoder = new TextDecoder('utf-8');
  let vendor: Uint8Array = new TextEncoder().encode('SongPoint');
  const preservedComments: string[] = [];
  const otherBlocks: Array<{ type: number; payload: Uint8Array }> = [];

  while (!isLast && pos + 4 <= sourceBytes.length) {
    const hdr = sourceBytes[pos];
    isLast = (hdr & 0x80) !== 0;
    const blockType = hdr & 0x7f;
    const blockLen =
      (sourceBytes[pos + 1] << 16) |
      (sourceBytes[pos + 2] << 8) |
      sourceBytes[pos + 3];
    pos += 4;
    if (pos + blockLen > sourceBytes.length) return null;
    const payload = sourceBytes.subarray(pos, pos + blockLen);
    pos += blockLen;

    if (blockType === 4 && payload.length >= 8) {
      let cPos = 0;
      const vendorLen = readUint32LE(payload, cPos);
      cPos += 4;
      if (cPos + vendorLen <= payload.length) {
        vendor = payload.subarray(cPos, cPos + vendorLen);
        cPos += vendorLen;
      }
      if (cPos + 4 <= payload.length) {
        const count = readUint32LE(payload, cPos);
        cPos += 4;
        for (let i = 0; i < count && cPos + 4 <= payload.length; i++) {
          const entryLen = readUint32LE(payload, cPos);
          cPos += 4;
          if (cPos + entryLen > payload.length) break;
          const entry = decoder.decode(payload.subarray(cPos, cPos + entryLen));
          cPos += entryLen;
          const eqIdx = entry.indexOf('=');
          if (eqIdx > 0) {
            const key = entry.slice(0, eqIdx).toUpperCase();
            if (!MANAGED_VORBIS_KEYS.has(key)) {
              preservedComments.push(entry);
            }
          }
        }
      }
    } else if (blockType === 6 || blockType === 1) {
      // Replace PICTURE block (6) and skip old PADDING (1)
    } else {
      otherBlocks.push({ type: blockType, payload });
    }
  }

  const audioFrames = sourceBytes.subarray(pos);
  const newComments: string[] = [];
  if (update.title.trim()) newComments.push(`TITLE=${update.title.trim()}`);
  if (update.artist.trim()) newComments.push(`ARTIST=${update.artist.trim()}`);
  if (update.album.trim()) newComments.push(`ALBUM=${update.album.trim()}`);
  if (update.albumArtist.trim()) newComments.push(`ALBUMARTIST=${update.albumArtist.trim()}`);
  if (update.genre.trim()) newComments.push(`GENRE=${update.genre.trim()}`);
  if (update.year && update.year.trim()) {
    newComments.push(`DATE=${update.year.trim().slice(0, 4)}`);
  }
  if (Number.isFinite(update.trackNumber) && update.trackNumber > 0) {
    newComments.push(`TRACKNUMBER=${Math.round(update.trackNumber)}`);
  }
  newComments.push(...preservedComments);

  const outputBlocks: Array<{ type: number; payload: Uint8Array }> = [];
  // STREAMINFO (type 0) must always be the very first block in FLAC
  for (const blk of otherBlocks) {
    if (blk.type === 0) outputBlocks.push(blk);
  }
  outputBlocks.push({
    type: 4,
    payload: buildFlacVorbisCommentPayload(vendor, newComments),
  });
  if (update.coverArt) {
    const image = decodeDataUrlImage(update.coverArt);
    if (image) {
      outputBlocks.push({
        type: 6,
        payload: buildFlacPicturePayload(image),
      });
    }
  }
  for (const blk of otherBlocks) {
    if (blk.type !== 0) outputBlocks.push(blk);
  }

  const parts: Uint8Array[] = [new Uint8Array([0x66, 0x4c, 0x61, 0x43])];
  for (let i = 0; i < outputBlocks.length; i++) {
    const blk = outputBlocks[i];
    const last = i === outputBlocks.length - 1;
    parts.push(buildFlacBlockHeader(blk.type, blk.payload.length, last), blk.payload);
  }
  parts.push(audioFrames);
  return concatBytes(parts);
}

export async function writeMetadataToAudioBlob(
  sourceBlob: Blob,
  track: Pick<Track, 'format' | 'mimeType' | 'fileName'>,
  update: TrackMetadataUpdate
): Promise<{ blob: Blob; written: boolean; format: string }> {
  const fmt = (track.format || '').toUpperCase();
  const lowerName = (track.fileName || '').toLowerCase();
  const isMp3 = fmt === 'MP3' || lowerName.endsWith('.mp3') || sourceBlob.type.includes('mpeg');
  const isFlac = fmt === 'FLAC' || lowerName.endsWith('.flac') || sourceBlob.type.includes('flac');

  if (!isMp3 && !isFlac) {
    return { blob: sourceBlob, written: false, format: fmt || 'AUDIO' };
  }

  const buffer = await sourceBlob.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (isFlac) {
    const updated = writeFlacTags(bytes, update);
    if (!updated) {
      return { blob: sourceBlob, written: false, format: 'FLAC' };
    }
    return {
      blob: new Blob([updated.slice()], { type: sourceBlob.type || 'audio/flac' }),
      written: true,
      format: 'FLAC',
    };
  }

  const updated = writeMp3Tags(bytes, update);
  return {
    blob: new Blob([updated.slice()], { type: sourceBlob.type || 'audio/mpeg' }),
    written: true,
    format: 'MP3',
  };
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

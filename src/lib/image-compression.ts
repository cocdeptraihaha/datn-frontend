export const UPLOAD_IMAGE_MAX_EDGE = 2048;
export const UPLOAD_IMAGE_TARGET_BYTES = 1024 * 1024;

export type ImageCompressionOptions = {
  maxEdge?: number;
  targetBytes?: number;
};

export type ImageDimensions = {
  width: number;
  height: number;
};

const HEADER_BYTES = 128 * 1024;
const COMPRESSIBLE_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const QUALITY_ATTEMPTS = [0.82, 0.72, 0.62, 0.52];
const SCALE_ATTEMPTS = [1, 0.8, 0.65];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const compressionCache = new WeakMap<File, Promise<File>>();

const ascii = (bytes: Uint8Array, offset: number, length: number) => {
  let value = "";
  for (let index = 0; index < length && offset + index < bytes.length; index += 1) {
    value += String.fromCharCode(bytes[offset + index]);
  }
  return value;
};

const uint16be = (bytes: Uint8Array, offset: number) =>
  (bytes[offset] << 8) | bytes[offset + 1];

const uint16le = (bytes: Uint8Array, offset: number) =>
  bytes[offset] | (bytes[offset + 1] << 8);

const uint32be = (bytes: Uint8Array, offset: number) =>
  ((bytes[offset] << 24) |
    (bytes[offset + 1] << 16) |
    (bytes[offset + 2] << 8) |
    bytes[offset + 3]) >>>
  0;

const uint32le = (bytes: Uint8Array, offset: number) =>
  (bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)) >>>
  0;

const uint24le = (bytes: Uint8Array, offset: number) =>
  bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);

const isPng = (bytes: Uint8Array) =>
  bytes.length >= PNG_SIGNATURE.length &&
  PNG_SIGNATURE.every((value, index) => bytes[index] === value);

const isWebp = (bytes: Uint8Array) =>
  bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP";

const pngIsAnimated = (bytes: Uint8Array) => {
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = uint32be(bytes, offset);
    const type = ascii(bytes, offset + 4, 4);
    if (type === "acTL") return true;
    if (type === "IDAT" || type === "IEND") return false;
    const next = offset + 12 + length;
    if (next <= offset) return true;
    if (next > bytes.length) return true;
    offset = next;
  }
  return true;
};

const webpIsAnimated = (bytes: Uint8Array) => {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = uint32le(bytes, offset + 4);
    const dataOffset = offset + 8;
    if (type === "ANIM") return true;
    if (type === "VP8X" && dataOffset < bytes.length && (bytes[dataOffset] & 0x02) !== 0) {
      return true;
    }
    const next = dataOffset + size + (size % 2);
    if (next <= offset) return false;
    offset = next;
  }
  return false;
};

export const detectAnimatedImage = (bytes: Uint8Array): boolean => {
  if (isPng(bytes)) return pngIsAnimated(bytes);
  if (isWebp(bytes)) return webpIsAnimated(bytes);
  return false;
};

const readJpegDimensions = (bytes: Uint8Array): ImageDimensions | null => {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return null;
    const length = uint16be(bytes, offset + 2);
    if (length < 2) return null;
    const isStartOfFrame =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isStartOfFrame) {
      const height = uint16be(bytes, offset + 5);
      const width = uint16be(bytes, offset + 7);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    offset += 2 + length;
  }
  return null;
};

const readWebpDimensions = (bytes: Uint8Array): ImageDimensions | null => {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = uint32le(bytes, offset + 4);
    const dataOffset = offset + 8;
    if (type === "VP8X" && dataOffset + 10 <= bytes.length) {
      return {
        width: 1 + uint24le(bytes, dataOffset + 4),
        height: 1 + uint24le(bytes, dataOffset + 7),
      };
    }
    if (type === "VP8L" && dataOffset + 5 <= bytes.length && bytes[dataOffset] === 0x2f) {
      const bits = uint32le(bytes, dataOffset + 1);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    if (type === "VP8 " && dataOffset + 10 <= bytes.length) {
      if (
        bytes[dataOffset + 3] !== 0x9d ||
        bytes[dataOffset + 4] !== 0x01 ||
        bytes[dataOffset + 5] !== 0x2a
      ) {
        return null;
      }
      return {
        width: uint16le(bytes, dataOffset + 6) & 0x3fff,
        height: uint16le(bytes, dataOffset + 8) & 0x3fff,
      };
    }
    const next = dataOffset + size + (size % 2);
    if (next <= offset) return null;
    offset = next;
  }
  return null;
};

export const readImageDimensions = (bytes: Uint8Array): ImageDimensions | null => {
  if (isPng(bytes) && bytes.length >= 24) {
    const width = uint32be(bytes, 16);
    const height = uint32be(bytes, 20);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (isWebp(bytes)) return readWebpDimensions(bytes);
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return readJpegDimensions(bytes);
  }
  return null;
};

export const isCompressibleImage = (file: Pick<File, "type">) =>
  COMPRESSIBLE_TYPES.has(file.type.toLowerCase());

const readBlobBytes = (blob: Blob): Promise<ArrayBuffer> => {
  if (typeof blob.arrayBuffer === "function") return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
};

const readHeader = async (file: File) =>
  new Uint8Array(await readBlobBytes(file.slice(0, Math.min(file.size, HEADER_BYTES))));

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

const decodeImage = async (file: File): Promise<DecodedImage | null> => {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch (error) {
      console.warn("[image-compression] createImageBitmap failed", error);
    }
  }

  if (
    typeof Image === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return null;
  }

  let url: string;
  try {
    url = URL.createObjectURL(file);
  } catch (error) {
    console.warn("[image-compression] object URL unavailable", error);
    return null;
  }

  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("image decode failed"));
      image.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    console.warn("[image-compression] image element decode failed", error);
    return null;
  }
};

const canvasToWebp = async (
  source: CanvasImageSource,
  width: number,
  height: number,
  quality: number,
): Promise<Blob | null> => {
  if (typeof OffscreenCanvas === "function") {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, width, height);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality });
    return blob.type === "image/webp" ? blob : null;
  }

  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob && blob.type === "image/webp" ? blob : null),
      "image/webp",
      quality,
    );
  });
};

const toWebpFile = (file: File, blob: Blob) => {
  const name = `${file.name.replace(/\.[^./\\]*$/, "") || "image"}.webp`;
  return new File([blob], name, {
    type: "image/webp",
    lastModified: file.lastModified,
  });
};

const prepareImage = async (
  file: File,
  options: ImageCompressionOptions,
): Promise<File> => {
  const maxEdge = options.maxEdge ?? UPLOAD_IMAGE_MAX_EDGE;
  const targetBytes = options.targetBytes ?? UPLOAD_IMAGE_TARGET_BYTES;

  if (!isCompressibleImage(file) || file.size === 0) return file;

  try {
    const header = await readHeader(file);
    if (detectAnimatedImage(header)) return file;

    const dimensions = readImageDimensions(header);
    const withinEdge =
      !dimensions || (dimensions.width <= maxEdge && dimensions.height <= maxEdge);
    if (file.size <= targetBytes && withinEdge) return file;

    const decoded = await decodeImage(file);
    if (!decoded || decoded.width <= 0 || decoded.height <= 0) return file;

    try {
      const baseScale = Math.min(1, maxEdge / Math.max(decoded.width, decoded.height));
      let best: Blob | null = null;

      for (const scale of SCALE_ATTEMPTS) {
        const width = Math.max(1, Math.round(decoded.width * baseScale * scale));
        const height = Math.max(1, Math.round(decoded.height * baseScale * scale));

        for (const quality of QUALITY_ATTEMPTS) {
          const blob = await canvasToWebp(decoded.source, width, height, quality);
          if (!blob) return file;
          if (!best || blob.size < best.size) best = blob;
          if (blob.size <= targetBytes && blob.size < file.size) {
            return toWebpFile(file, blob);
          }
        }
      }

      if (best && best.size < file.size) return toWebpFile(file, best);
      return file;
    } finally {
      decoded.close();
    }
  } catch (error) {
    console.warn("[image-compression] compression failed, uploading original", error);
    return file;
  }
};

export const compressImageForUpload = (
  file: File,
  options: ImageCompressionOptions = {},
): Promise<File> => {
  if (options.maxEdge !== undefined || options.targetBytes !== undefined) {
    return prepareImage(file, options);
  }

  const cached = compressionCache.get(file);
  if (cached) return cached;

  const pending = prepareImage(file, options);
  compressionCache.set(file, pending);
  return pending;
};

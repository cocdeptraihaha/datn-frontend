import { afterEach, describe, expect, it, vi } from "vitest";
import {
  UPLOAD_IMAGE_MAX_EDGE,
  UPLOAD_IMAGE_TARGET_BYTES,
  compressImageForUpload,
  detectAnimatedImage,
  readImageDimensions,
} from "@/lib/image-compression";

const ascii = (value: string) => Array.from(value, (character) => character.charCodeAt(0));

const u16be = (value: number) => [(value >>> 8) & 0xff, value & 0xff];
const u16le = (value: number) => [value & 0xff, (value >>> 8) & 0xff];
const u24le = (value: number) => [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff];
const u32be = (value: number) => [
  (value >>> 24) & 0xff,
  (value >>> 16) & 0xff,
  (value >>> 8) & 0xff,
  value & 0xff,
];
const u32le = (value: number) => [
  value & 0xff,
  (value >>> 8) & 0xff,
  (value >>> 16) & 0xff,
  (value >>> 24) & 0xff,
];

const pngChunk = (type: string, data: number[]) => [
  ...u32be(data.length),
  ...ascii(type),
  ...data,
  0,
  0,
  0,
  0,
];

const webpChunk = (type: string, data: number[]) => [
  ...ascii(type),
  ...u32le(data.length),
  ...data,
  ...(data.length % 2 === 1 ? [0] : []),
];

const pngBytes = ({
  animated = false,
  width = 4000,
  height = 2000,
}: { animated?: boolean; width?: number; height?: number } = {}) =>
  new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...pngChunk("IHDR", [...u32be(width), ...u32be(height), 8, 6, 0, 0, 0]),
    ...(animated ? pngChunk("acTL", [0, 0, 0, 2, 0, 0, 0, 0]) : []),
    ...pngChunk("IDAT", [0]),
  ]);

const webpBytes = ({
  animated = false,
  width = 4000,
  height = 2000,
}: { animated?: boolean; width?: number; height?: number } = {}) => {
  const body = [
    ...ascii("WEBP"),
    ...webpChunk("VP8X", [
      animated ? 0x02 : 0x00,
      0,
      0,
      0,
      ...u24le(width - 1),
      ...u24le(height - 1),
    ]),
  ];
  return new Uint8Array([...ascii("RIFF"), ...u32le(body.length), ...body]);
};

const webpVp8Bytes = (width: number, height: number) => {
  const body = [
    ...ascii("WEBP"),
    ...webpChunk("VP8 ", [
      0x00,
      0x00,
      0x00,
      0x9d,
      0x01,
      0x2a,
      ...u16le(width),
      ...u16le(height),
    ]),
  ];
  return new Uint8Array([...ascii("RIFF"), ...u32le(body.length), ...body]);
};

const concatBytes = (...chunks: Uint8Array[]) => {
  const result = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
};

const largeAncillaryPng = () => {
  const dataLength = 150_000;
  const textChunk = new Uint8Array(12 + dataLength);
  textChunk.set(u32be(dataLength), 0);
  textChunk.set(ascii("tEXt"), 4);

  return concatBytes(
    new Uint8Array([
      0x89,
      0x50,
      0x4e,
      0x47,
      0x0d,
      0x0a,
      0x1a,
      0x0a,
      ...pngChunk("IHDR", [...u32be(1200), ...u32be(800), 8, 6, 0, 0, 0]),
    ]),
    textChunk,
    new Uint8Array(pngChunk("acTL", [0, 0, 0, 2, 0, 0, 0, 0])),
    new Uint8Array(pngChunk("IDAT", [0])),
  );
};

const jpegBytes = (width: number, height: number) =>
  new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xe0,
    0x00,
    0x04,
    0x00,
    0x00,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    ...u16be(height),
    ...u16be(width),
    0x03,
    0x01,
    0x11,
    0x00,
    0x02,
    0x11,
    0x00,
    0x03,
    0x11,
    0x00,
    0xff,
    0xd9,
  ]);

const makeFile = (bytes: Uint8Array, name: string, type: string, size = bytes.length) => {
  const content = new Uint8Array(Math.max(size, bytes.length));
  content.set(bytes);
  return new File([content], name, { type, lastModified: 1_700_000_000_000 });
};

type Drawn = { width: number; height: number };

const installCanvasMock = (sizes: number[]) => {
  const drawn: Drawn[] = [];
  const fillRect = vi.fn();
  let encodeCall = 0;

  class FakeOffscreenCanvas {
    width: number;
    height: number;

    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
    }

    getContext() {
      return {
        imageSmoothingEnabled: false,
        imageSmoothingQuality: "low",
        drawImage: (
          _source: unknown,
          _x: number,
          _y: number,
          width: number,
          height: number,
        ) => {
          drawn.push({ width, height });
        },
        fillRect,
      };
    }

    async convertToBlob() {
      const size = sizes[Math.min(encodeCall, sizes.length - 1)];
      encodeCall += 1;
      return new Blob([new Uint8Array(size)], { type: "image/webp" });
    }
  }

  vi.stubGlobal("OffscreenCanvas", FakeOffscreenCanvas);
  return { drawn, fillRect };
};

const installBitmap = (width: number, height: number) => {
  const close = vi.fn();
  const create = vi.fn(async () => ({ width, height, close }));
  vi.stubGlobal("createImageBitmap", create);
  return { create, close };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("upload image compression", () => {
  it("uses a 2048 px long edge and a 1 MiB target", () => {
    expect(UPLOAD_IMAGE_MAX_EDGE).toBe(2048);
    expect(UPLOAD_IMAGE_TARGET_BYTES).toBe(1024 * 1024);
  });

  it("detects animated PNG and WebP while leaving static files alone", () => {
    expect(detectAnimatedImage(pngBytes({ animated: true }))).toBe(true);
    expect(detectAnimatedImage(pngBytes())).toBe(false);
    expect(detectAnimatedImage(webpBytes({ animated: true }))).toBe(true);
    expect(detectAnimatedImage(webpBytes())).toBe(false);
    expect(detectAnimatedImage(new Uint8Array([1, 2, 3, 4]))).toBe(false);
  });

  it("reads static image dimensions from the file header", () => {
    expect(readImageDimensions(pngBytes({ width: 4096, height: 2048 }))).toEqual({
      width: 4096,
      height: 2048,
    });
    expect(readImageDimensions(webpBytes({ width: 1200, height: 800 }))).toEqual({
      width: 1200,
      height: 800,
    });
    expect(readImageDimensions(jpegBytes(640, 480))).toEqual({ width: 640, height: 480 });
    expect(readImageDimensions(webpVp8Bytes(640, 480))).toEqual({ width: 640, height: 480 });
  });

  it("keeps an already small, in-bounds upload without decoding it", async () => {
    const create = vi.fn();
    vi.stubGlobal("createImageBitmap", create);
    const file = makeFile(pngBytes({ width: 1200, height: 800 }), "small.png", "image/png");

    const result = await compressImageForUpload(file);

    expect(result).toBe(file);
    expect(create).not.toHaveBeenCalled();
  });

  it("skips compression when a PNG chunk scan is cut off before acTL or IDAT", async () => {
    const create = vi.fn();
    vi.stubGlobal("createImageBitmap", create);
    const file = makeFile(largeAncillaryPng(), "large-text.png", "image/png");

    const result = await compressImageForUpload(file, { targetBytes: 1024 });

    expect(result).toBe(file);
    expect(create).not.toHaveBeenCalled();
  });

  it("does not compress animated PNG, animated WebP or excluded upload types", async () => {
    const create = vi.fn();
    vi.stubGlobal("createImageBitmap", create);

    const files = [
      makeFile(pngBytes({ animated: true }), "anim.png", "image/png", 2048),
      makeFile(webpBytes({ animated: true }), "anim.webp", "image/webp", 2048),
      makeFile(pngBytes(), "vector.svg", "image/svg+xml", 2048),
      makeFile(pngBytes(), "anim.gif", "image/gif", 2048),
      makeFile(pngBytes(), "clip.mp4", "video/mp4", 2048),
    ];

    for (const file of files) {
      await expect(compressImageForUpload(file, { targetBytes: 1024 })).resolves.toBe(file);
    }
    expect(create).not.toHaveBeenCalled();
  });

  it("scales the long edge, preserves alpha and emits a matching WebP filename", async () => {
    const { drawn, fillRect } = installCanvasMock([512]);
    const { create, close } = installBitmap(4096, 2048);
    const file = makeFile(
      pngBytes({ width: 4096, height: 2048 }),
      "photo.png",
      "image/png",
      2048,
    );

    const result = await compressImageForUpload(file, { targetBytes: 1024 });

    expect(drawn[0]).toEqual({ width: 2048, height: 1024 });
    expect(fillRect).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(file, { imageOrientation: "from-image" });
    expect(close).toHaveBeenCalledTimes(1);
    expect(result).not.toBe(file);
    expect(result.name).toBe("photo.webp");
    expect(result.type).toBe("image/webp");
    expect(result.size).toBe(512);
    expect(file.name).toBe("photo.png");
    expect(file.type).toBe("image/png");
  });

  it("never upscales an image smaller than the long-edge cap", async () => {
    const { drawn } = installCanvasMock([256]);
    installBitmap(800, 600);
    const file = makeFile(jpegBytes(800, 600), "wide.JPEG", "image/jpeg", 2048);

    const result = await compressImageForUpload(file, { targetBytes: 1024 });

    expect(drawn[0]).toEqual({ width: 800, height: 600 });
    expect(result.name).toBe("wide.webp");
  });

  it("tries more quality and scale steps until the target size is met", async () => {
    const { drawn } = installCanvasMock([2048, 2048, 2048, 2048, 700]);
    installBitmap(4096, 2048);
    const file = makeFile(
      pngBytes({ width: 4096, height: 2048 }),
      "huge.png",
      "image/png",
      8192,
    );

    const result = await compressImageForUpload(file, { targetBytes: 1024 });

    expect(result.size).toBe(700);
    expect(drawn).toHaveLength(5);
    expect(drawn[0]).toEqual({ width: 2048, height: 1024 });
    expect(drawn[4]).toEqual({ width: 1638, height: 819 });
  });

  it("avoids replacing an upload when every encode would grow it", async () => {
    installCanvasMock([4096]);
    installBitmap(800, 600);
    const file = makeFile(jpegBytes(800, 600), "compact.jpg", "image/jpeg", 2048);

    const result = await compressImageForUpload(file, { targetBytes: 1024 });

    expect(result).toBe(file);
  });

  it("falls back to the original file when decoding is unavailable or corrupt", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("decode failed")));
    vi.stubGlobal("URL", { createObjectURL: undefined, revokeObjectURL: undefined });
    const file = makeFile(new Uint8Array(2048), "broken.png", "image/png", 2048);

    const result = await compressImageForUpload(file, { targetBytes: 1024 });

    expect(result).toBe(file);
  });

});

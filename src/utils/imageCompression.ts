export interface CompressedImageResult {
  blob: Blob;
  contentType: string;
  extension: string;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export const MAX_RAW_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_COMPRESSED_IMAGE_BYTES = 1 * 1024 * 1024; // 1 MB

async function encodeCanvas(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  const webpBlob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/webp', quality);
  });

  if (webpBlob && webpBlob.type === 'image/webp') {
    return webpBlob;
  }

  const jpegBlob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/jpeg', quality);
  });

  if (!jpegBlob) {
    throw new Error('Image compression failed.');
  }
  return jpegBlob;
}

/**
 * Compresses, resizes, and optionally crops an image client-side using HTML5 Canvas
 * before uploading to Supabase Storage.
 */
export async function compressImageFile(
  file: File,
  options: {
    maxDimension?: number;
    maxWidth?: number;
    maxHeight?: number;
    aspectRatio?: number; // e.g. 4 / 5 for portrait product photography
    quality?: number;
  } = {}
): Promise<CompressedImageResult> {
  const {
    maxDimension = 1000,
    maxWidth,
    maxHeight,
    aspectRatio,
    quality = 0.8,
  } = options;

  if (!file || !ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    throw new Error('Only JPG, PNG, and WebP images are allowed.');
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Image is too large. Please select an image under 8 MB.');
  }

  const imageBitmapUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = imageBitmapUrl;
    });

    const srcW = img.naturalWidth;
    const srcH = img.naturalHeight;

    let sx = 0;
    let sy = 0;
    let sWidth = srcW;
    let sHeight = srcH;

    // Center-crop to target aspect ratio (e.g., 4:5) if requested
    if (aspectRatio && srcW > 0 && srcH > 0) {
      const srcRatio = srcW / srcH;
      if (srcRatio > aspectRatio) {
        sWidth = Math.round(srcH * aspectRatio);
        sx = Math.round((srcW - sWidth) / 2);
      } else if (srcRatio < aspectRatio) {
        sHeight = Math.round(srcW / aspectRatio);
        sy = Math.round((srcH - sHeight) / 2);
      }
    }

    const boundW = maxWidth ?? maxDimension;
    const boundH = maxHeight ?? (aspectRatio ? Math.round(boundW / aspectRatio) : maxDimension);

    const scale = Math.min(1, boundW / sWidth, boundH / sHeight);
    const targetWidth = Math.max(1, Math.round(sWidth * scale));
    const targetHeight = Math.max(
      1,
      aspectRatio ? Math.round(targetWidth / aspectRatio) : Math.round(sHeight * scale)
    );

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas unavailable for image compression.');
    }

    ctx.drawImage(
      img,
      sx,
      sy,
      sWidth,
      sHeight,
      0,
      0,
      targetWidth,
      targetHeight
    );

    let finalBlob = await encodeCanvas(canvas, quality);

    // Adaptive fallback pass if an ultra-dense image still exceeds 1 MB
    if (finalBlob.size >= MAX_COMPRESSED_IMAGE_BYTES) {
      finalBlob = await encodeCanvas(canvas, Math.min(0.65, quality));
    }

    if (finalBlob.size >= MAX_COMPRESSED_IMAGE_BYTES) {
      throw new Error(
        'Compressed image exceeds 1 MB limit. Please select a smaller image.'
      );
    }

    const extension = finalBlob.type === 'image/webp' ? 'webp' : 'jpg';
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Preview generation failed.'));
      reader.readAsDataURL(finalBlob);
    });

    return {
      blob: finalBlob,
      contentType: finalBlob.type,
      extension,
      dataUrl,
      originalBytes: file.size,
      compressedBytes: finalBlob.size,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(imageBitmapUrl);
  }
}

export function compressProductImage(file: File): Promise<CompressedImageResult> {
  return compressImageFile(file, {
    maxWidth: 1000,
    maxHeight: 1250,
    aspectRatio: 4 / 5,
    quality: 0.8,
  });
}

export function compressBrandLogo(file: File): Promise<CompressedImageResult> {
  return compressImageFile(file, {
    maxWidth: 400,
    maxHeight: 400,
    quality: 0.85,
  });
}

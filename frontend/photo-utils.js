/**
 * Compress a photo on-device using HTMLCanvasElement:
 * - Resizes longest side to max 1280px
 * - Encodes as JPEG quality ~0.6 (falls back to 0.45 if > 200 KB)
 * - Drawing onto canvas strips all EXIF metadata (camera, GPS, timestamps).
 */
export function compressPhotoFile(file, maxDim = 1280, maxBytes = 200 * 1024) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please choose a photo file (JPEG or PNG).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load the selected photo.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        if (dataUrl.length * 0.75 > maxBytes) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        }
        resolve({
          mimeType: 'image/jpeg',
          dataUrl,
          approxKb: Math.round((dataUrl.length * 0.75) / 1024)
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

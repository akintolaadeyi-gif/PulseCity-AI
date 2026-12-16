const SUPPORTED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export async function prepareReportImage(file) {
  if (!file) return undefined;

  if (!SUPPORTED_TYPES.includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP photograph.');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Photograph must be smaller than 10 MB.');
  }

  const image = await createImageBitmap(file);

  try {
    const maxDimension = 1280;

    const scale = Math.min(
      1,
      maxDimension / Math.max(image.width, image.height)
    );

    const canvas = document.createElement('canvas');

    canvas.width = Math.max(
      1,
      Math.round(image.width * scale)
    );

    canvas.height = Math.max(
      1,
      Math.round(image.height * scale)
    );

    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('Image processing unavailable.');
    }

    context.fillStyle = '#ffffff';

    context.fillRect(
      0, 0, canvas.width, canvas.height
    );

    context.drawImage(
      image,
      0, 0, canvas.width, canvas.height
    );

    const dataUrl = canvas.toDataURL(
      'image/jpeg',
      0.78
    );

    return {
      mimeType: 'image/jpeg',
      data: dataUrl.split(',')[1],
    };
  } finally {
    image.close();
  }
}

// Pasa una cara de la credencial a PNG tal y como se ve (sin la inclinación 3D ni el brillo
// que sigue al ratón). La librería se carga solo al pulsar «Descargar».

const skip = (n: Node) => !(n instanceof Element && (n.classList.contains('glare') || n.classList.contains('holo')));

/** ancho del PNG: siempre el mismo, sea cual sea la pantalla */
const PNG_WIDTH = 1020;

export async function cardBlob(face: HTMLElement): Promise<Blob> {
  const { domToBlob } = await import('modern-screenshot');
  await document.fonts?.ready;
  return domToBlob(face, {
    scale: PNG_WIDTH / face.offsetWidth,
    width: face.offsetWidth,
    height: face.offsetHeight,
    backgroundColor: null,
    filter: skip,
    // la cara trasera está girada 180° dentro de la tarjeta: en la imagen va de frente
    style: { transform: 'none', backfaceVisibility: 'visible' },
    type: 'image/png',
  });
}

export async function downloadCard(face: HTMLElement, filename: string) {
  const url = URL.createObjectURL(await cardBlob(face));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** comparte la imagen con el menú del sistema (móviles); false si el navegador no sabe */
export async function shareCardImage(face: HTMLElement, filename: string, text: string): Promise<boolean> {
  const file = new File([await cardBlob(face)], filename, { type: 'image/png' });
  if (!navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], text });
  } catch {}
  return true;
}

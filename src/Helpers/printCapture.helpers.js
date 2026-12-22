import { captureToBlob } from "./screenshot.helpers";

const JPEG_QUALITY = 0.92;

const createCanvas = (width, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
};

const drawCard = async (element, { width, height }, pixelScale) => {
  const { canvas, context } = createCanvas(width * pixelScale, height * pixelScale);
  for (const child of element.children) {
    if (!child.offsetWidth || !child.offsetHeight) continue;
    const bitmap = await createImageBitmap(await captureToBlob(child, { scale: pixelScale }));
    context.drawImage(
      bitmap,
      child.offsetLeft * pixelScale,
      child.offsetTop * pixelScale,
      child.offsetWidth * pixelScale,
      child.offsetHeight * pixelScale,
    );
    bitmap.close();
  }
  return canvas;
};

const turnCanvas = (source, rotation) => {
  if (!rotation) return source;
  const isTurned = rotation % 180 !== 0;
  const { canvas, context } = createCanvas(
    isTurned ? source.height : source.width,
    isTurned ? source.width : source.height,
  );
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
};

const toJpeg = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The card is empty"))),
      "image/jpeg",
      JPEG_QUALITY,
    ),
  );

export const getSlotName = ({ item, side }) => `${item.key}|${side}`;

export const captureSlotCard = async (stage, image, pixelScale) => {
  const name = getSlotName(image);
  const element = [...stage.querySelectorAll("[data-slot]")].find(({ dataset }) => dataset.slot === name);
  if (!element) throw new Error(`Card not found: ${name}`);

  const card = await drawCard(element, image.item.native, pixelScale);
  const turned = turnCanvas(card, image.rotation);
  const jpeg = await toJpeg(turned);
  card.width = 0;
  turned.width = 0;
  return new Uint8Array(await jpeg.arrayBuffer());
};

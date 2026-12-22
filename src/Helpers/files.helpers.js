const PDF_TYPE = "application/pdf";

const toFile = (blob, name) => new File([blob], name, { type: PDF_TYPE });

export const canShareFiles = () => {
  if (!window.matchMedia?.("(pointer: coarse)").matches || !navigator.canShare) return false;
  return navigator.canShare({ files: [toFile(new Blob(["pdf"]), "cards.pdf")] });
};

export const downloadFile = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

export const shareFile = async (blob, name) => {
  try {
    await navigator.share({ files: [toFile(blob, name)] });
  } catch (error) {
    if (error.name !== "AbortError") downloadFile(blob, name);
  }
};

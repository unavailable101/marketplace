export class InvalidInput extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export function required(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new InvalidInput(`Enter a ${label} of 1–${max} characters.`);
  }
  return value.trim();
}

export function email(value: unknown) {
  const address = required(value, "contact email", 255);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))
    throw new InvalidInput("Enter a valid email address.");
  return address;
}

export function failure(error: unknown) {
  if (error instanceof InvalidInput)
    return Response.json({ error: error.message }, { status: error.status });
  console.error("Marketplace request failed", error);
  return Response.json(
    { error: "The marketplace is temporarily unavailable. Please try again." },
    { status: 500 },
  );
}

export const maxPhotoSize = 5 * 1024 * 1024;

export async function photoInput(value: FormDataEntryValue | null) {
  if (!value || typeof value === "string" || !value.size)
    throw new InvalidInput("Choose a listing photo.");
  if (value.size > maxPhotoSize)
    throw new InvalidInput("Choose a photo under 5 MB.", 413);
  const bytes = Buffer.from(await value.arrayBuffer());
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])))
    return { bytes, extension: "jpg" };
  if (
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return { bytes, extension: "png" };
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return { bytes, extension: "webp" };
  throw new InvalidInput("Choose a JPEG, PNG, or WebP photo.");
}

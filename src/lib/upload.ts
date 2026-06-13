import imageCompression from "browser-image-compression";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";

import { getFirebaseStorage } from "./firebase";

export async function compressAndUploadImage(file: File, path: string): Promise<string> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.5,
    maxWidthOrHeight: 1280,
    initialQuality: 0.82,
    useWebWorker: true,
  });
  const storageRef = ref(getFirebaseStorage(), path);
  await uploadBytes(storageRef, compressed, { contentType: compressed.type });
  return getDownloadURL(storageRef);
}

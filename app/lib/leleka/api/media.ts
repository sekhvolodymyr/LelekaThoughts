import type { Media } from "../types";
import { SUPABASE_URL, PUBLIC_KEY } from "../config";
import { validMedia } from "../media";
import { supabase } from "./supabase";
import { action } from "./actions";

export async function upload(
  file: File,
  userId: string,
  privateMedia = false,
): Promise<Media> {
  const state = await action("upload_status");
  if (!state.enabled)
    throw new Error(
      "Завантаження медіа тимчасово призупинено. Текстові публікації доступні.",
    );
  let duration: number | undefined;
  let blob: Blob = file;
  if (file.type.startsWith("video/")) {
    duration = await new Promise<number>((resolve, reject) => {
      const video = document.createElement("video");
      const url = URL.createObjectURL(file);
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        resolve(video.duration);
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Не вдалося прочитати відео"));
      };
      video.src = url;
    });
    if (!Number.isFinite(duration) || duration > 30)
      throw new Error("Відео має тривати до 30 секунд");
  } else if (file.type.startsWith("image/") && file.type !== "image/gif") {
    const image = await createImageBitmap(file);
    const ratio = Math.min(1, 1800 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * ratio);
    canvas.height = Math.round(image.height * ratio);
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Не вдалося обробити фото"))),
        "image/webp",
        0.85,
      ),
    );
  } else if (!file.type.startsWith("image/"))
    throw new Error("Оберіть фото або відео");
  if (blob.size > 50 * 1024 * 1024)
    throw new Error(
      "Один файл має бути до 50 МБ — технічне обмеження сховища.",
    );
  if (!userId) throw new Error("Увійдіть до акаунта");
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Увійдіть до акаунта");
  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/${privateMedia ? "private-media" : "media"}`,
    {
      method: "POST",
      headers: {
        apikey: PUBLIC_KEY,
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": blob.type,
      },
      body: blob,
    },
  );
  const result: unknown = await response.json();
  if (!result || typeof result !== "object")
    throw new Error("Некоректна відповідь медіасервісу");
  const media = result as Record<string, unknown>;
  if (!response.ok)
    throw new Error(String(media.error || "Не вдалося завантажити медіа"));
  if (privateMedia && media.bucket !== "private-media")
    throw new Error("Приватний медіасервіс не підтвердив захищене сховище");
  const completed = { ...media, ...(duration ? { duration } : {}) };
  if (!validMedia(completed))
    throw new Error("Некоректна відповідь медіасервісу");
  return completed;
}
export async function removeMedia(media: Media[]) {
  for (const bucket of ["media", "private-media"] as const) {
    const paths = media
      .filter((x) => (x.bucket || "media") === bucket)
      .map((x) => x.path)
      .filter(Boolean);
    if (paths.length) {
      const { error } = await supabase.storage.from(bucket).remove(paths);
      if (error) throw new Error(error.message);
    }
  }
}

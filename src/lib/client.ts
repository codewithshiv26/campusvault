export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
  });

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const error = (data as { error?: { message?: string; code?: string } } | null)
      ?.error;
    throw new ApiError(
      error?.message ?? `Request failed (${response.status})`,
      response.status,
      error?.code,
      data,
    );
  }

  return data as T;
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
  return apiFetch<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function patchJson<T>(url: string, body: unknown): Promise<T> {
  return apiFetch<T>(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type CloudinarySignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
};

export type SupabaseUploadTarget = {
  bucket: string;
  path: string;
  token: string;
  uploadUrl: string;
  publicUrl: string;
};

/**
 * Uploads a file straight to a signed Supabase object URL.
 *
 * The upload bypasses the app server, so the file size is not limited by the
 * request body size of the hosting platform.
 */
export function uploadToSupabase(
  file: File,
  target: SupabaseUploadTarget,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; path: string; bytes: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", target.uploadUrl);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          url: target.publicUrl,
          path: target.path,
          bytes: file.size,
        });
        return;
      }
      reject(new Error("Upload to storage failed."));
    };

    xhr.onerror = () =>
      reject(new Error("Upload failed. Please check your connection."));

    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.send(file);
  });
}

export function uploadToCloudinary(
  file: File,
  signature: CloudinarySignature,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; publicId: string; bytes: number; format: string }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", signature.apiKey);
    form.append("timestamp", String(signature.timestamp));
    form.append("signature", signature.signature);
    form.append("folder", signature.folder);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", signature.uploadUrl);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          public_id?: string;
          bytes?: number;
          format?: string;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          resolve({
            url: data.secure_url,
            publicId: data.public_id ?? "",
            bytes: data.bytes ?? file.size,
            format: data.format ?? "",
          });
        } else {
          reject(
            new Error(data.error?.message ?? "Upload to storage failed."),
          );
        }
      } catch {
        reject(new Error("Upload to storage failed."));
      }
    };

    xhr.onerror = () =>
      reject(new Error("Upload failed. Please check your connection."));
    xhr.send(form);
  });
}

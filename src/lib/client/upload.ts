'use client'

export interface SignedUpload {
  cloud: string
  apiKey: string
  publicId: string
  timestamp: number
  overwrite: string
  signature: string
}

export interface UploadedImage {
  public_id: string
  version: number
  width: number
  height: number
}

export const isImageFile = (f: File) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)

/** Phone photos are often 5–12 MB: shrink to at most 2400 px before uploading. HEIC that the browser
 *  can't decode is sent as-is (Cloudinary converts it). */
export async function prepareImage(file: File, maxSide = 2400): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.type === 'image/jpeg' && file.size < 4_000_000) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.9),
    )
  } catch {
    return file
  }
}

/** Direct, signed upload to Cloudinary with progress (0–1). */
export function uploadToCloudinary(blob: Blob, signed: SignedUpload, onProgress: (p: number) => void): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', blob)
    form.append('api_key', signed.apiKey)
    form.append('timestamp', String(signed.timestamp))
    form.append('public_id', signed.publicId)
    form.append('overwrite', signed.overwrite)
    form.append('signature', signed.signature)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${signed.cloud}/image/upload`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      if (xhr.status >= 300) return reject(new Error(`Cloudinary ${xhr.status}: ${xhr.responseText.slice(0, 200)}`))
      try {
        resolve(JSON.parse(xhr.responseText) as UploadedImage)
      } catch (error) {
        reject(error)
      }
    }
    xhr.onerror = () => reject(new Error('network'))
    xhr.send(form)
  })
}

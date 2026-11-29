import type { ProductImage } from './schema'

export const isLocalImage = (img: ProductImage) => img.publicId.startsWith('/')

/** The `src` handed to next/image: a local path, or "v<version>/<publicId>" for Cloudinary. */
export const imageSrc = (img: ProductImage) =>
  isLocalImage(img) ? img.publicId : `${img.version ? `v${img.version}/` : ''}${img.publicId}`

/** Absolute 1200×630 share image (Open Graph) cropped by Cloudinary around the most interesting area. */
export function shareImageUrl(img: ProductImage, siteUrl: string): string {
  if (isLocalImage(img)) return `${siteUrl}${img.publicId}`
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  return `https://res.cloudinary.com/${cloud}/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/${imageSrc(img)}`
}

/** Absolute URL of a reasonably large version, for structured data. */
export function absoluteImageUrl(img: ProductImage, siteUrl: string): string {
  if (isLocalImage(img)) return `${siteUrl}${img.publicId}`
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  return `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,c_limit,w_1200/${imageSrc(img)}`
}

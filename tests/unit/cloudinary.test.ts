import { v2 as cloudinary } from 'cloudinary'
import { describe, expect, it } from 'vitest'
import { signParams } from '@/lib/cloudinary-sign'
import imageLoader from '@/lib/image-loader'

describe('Cloudinary upload signature', () => {
  it('matches the official SDK', () => {
    const params = { public_id: 'mirabelle/products/babka-1a2b3c4d', timestamp: 1764400000, overwrite: 'false' }
    expect(signParams(params, 'test-secret')).toBe(cloudinary.utils.api_sign_request(params, 'test-secret'))
  })
  it('ignores file, api_key and empty values', () => {
    const base = { public_id: 'x', timestamp: 1 }
    expect(signParams({ ...base, api_key: 'k', file: 'f', folder: '' }, 's')).toBe(signParams(base, 's'))
  })
})

describe('image loader', () => {
  it('asks Cloudinary for the right width in a modern format', () => {
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'demo'
    expect(imageLoader({ src: 'v12/mirabelle/products/babka', width: 640 })).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_640/v12/mirabelle/products/babka',
    )
  })
  it('passes local demo images through', () => {
    expect(imageLoader({ src: '/seed/babka.jpg', width: 640 })).toBe('/seed/babka.jpg?w=640')
  })
})

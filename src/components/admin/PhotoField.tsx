'use client'
import Image from 'next/image'
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { imageSrc } from '@/lib/images'
import { isImageFile, prepareImage, uploadToCloudinary } from '@/lib/client/upload'
import type { ProductImage } from '@/lib/schema'
import { signUpload } from '@/lib/server/actions/admin'
import { Icon, useAdmin, useRunAction } from './ui'

type Focus = { x: number; y: number }

export function PhotoField({
  image,
  focus,
  nameHint,
  onImage,
  onFocus,
}: {
  image: ProductImage | null
  focus: Focus
  nameHint: string
  onImage: (img: ProductImage | null) => void
  onFocus: (f: Focus) => void
}) {
  const { t } = useAdmin()
  const run = useRunAction()
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')

  const pick = async (file: File | undefined) => {
    if (!file) return
    setError('')
    if (!isImageFile(file)) return setError(t.form.errors.fileType)
    setProgress(0)
    try {
      const blob = await prepareImage(file)
      const signed = await run(() => signUpload(nameHint), { success: false, refresh: false })
      if (!signed.ok) {
        setError(signed.error === 'upload-not-configured' ? t.form.errors.uploadSetup : t.form.errors.upload)
        return
      }
      const uploaded = await uploadToCloudinary(blob, signed.data, setProgress)
      onImage({ publicId: uploaded.public_id, version: uploaded.version, width: uploaded.width, height: uploaded.height })
      onFocus({ x: 50, y: 50 })
    } catch {
      setError(t.form.errors.upload)
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ''
    }
  }

  const setFromPointer = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)))
    onFocus({ x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) })
  }
  const nudge = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]
    if (!step) return
    e.preventDefault()
    onFocus({ x: Math.min(100, Math.max(0, focus.x + step[0])), y: Math.min(100, Math.max(0, focus.y + step[1])) })
  }

  const position = `${focus.x}% ${focus.y}%`
  return (
    <div className="photo">
      {image && (
        <>
          <button type="button" className="focus" onClick={setFromPointer} onKeyDown={nudge} aria-label={t.form.photoFocus}>
            <Image src={imageSrc(image)} alt="" width={image.width} height={image.height} sizes="(max-width: 480px) 92vw, (min-width: 1440px) 29.2vw, 420px" />
            <span className="dot" style={{ left: `${focus.x}%`, top: `${focus.y}%` }} />
          </button>
          <p className="hint">{t.form.photoFocus}</p>
          <div className="previews" aria-hidden="true">
            <span className="circle">
              <Image src={imageSrc(image)} alt="" width={image.width} height={image.height} sizes="(min-width: 1440px) 5.6vw, 80px" style={{ objectPosition: position }} />
            </span>
            <span className="arch">
              <Image src={imageSrc(image)} alt="" width={image.width} height={image.height} sizes="(min-width: 1440px) 5.6vw, 80px" style={{ objectPosition: position }} />
            </span>
          </div>
        </>
      )}
      {progress !== null && (
        <div>
          <p className="hint" aria-live="polite">
            {t.form.photoUploading} {Math.round(progress * 100)}%
          </p>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={t.form.photoUploading}>
            <i style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>
      )}
      <div className="pactions">
        <input ref={input} id="f-photo" type="file" accept="image/*,.heic,.heif" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" className="b alt small" onClick={() => input.current?.click()} aria-disabled={progress !== null}>
          <Icon name="camera" />
          {image ? t.form.photoReplace : t.form.photoAdd}
        </button>
        {image && (
          <button type="button" className="b danger alt small" onClick={() => onImage(null)}>
            {t.form.photoRemove}
          </button>
        )}
      </div>
      {error && (
        <p className="ferr" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

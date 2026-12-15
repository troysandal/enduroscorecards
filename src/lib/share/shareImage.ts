// Sharing an image. Native: the system share sheet through @capacitor/share. Web and PWA: the
// browser's share sheet where it takes files, a download otherwise. See DESIGN.md "Sharing".
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { alertDialog } from '../dialogs.svelte'
import { getRunMode } from '../../platform'

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1]!)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function shareNative(blob: Blob, fileName: string, title: string): Promise<void> {
  // The cache directory is in Android's FileProvider paths, and the OS reclaims it.
  const { uri } = await Filesystem.writeFile({
    path: `share/${fileName}`,
    directory: Directory.Cache,
    data: await toBase64(blob),
    recursive: true,
  })
  try {
    await Share.share({ title, files: [uri] })
  } catch (error) {
    // Closing the share sheet rejects too.
    if (!/cancel/i.test(String((error as Error)?.message ?? error))) throw error
  }
}

function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

async function shareWeb(blob: Blob, fileName: string, title: string): Promise<void> {
  const files = [new File([blob], fileName, { type: blob.type })]
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ title, files })
      return
    } catch (error) {
      if ((error as Error).name === 'AbortError') return
      console.warn('Web share failed, downloading instead', error)
    }
  }
  download(blob, fileName)
}

/** Never throws: a failure is reported in a dialog. */
export async function shareImage(blob: Blob, fileName: string, title: string): Promise<void> {
  try {
    if (getRunMode() === 'native') await shareNative(blob, fileName, title)
    else await shareWeb(blob, fileName, title)
  } catch (error) {
    console.warn('Share failed', error)
    await alertDialog({ title: 'Share failed', message: 'The score card could not be shared.' })
  }
}

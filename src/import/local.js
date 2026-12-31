// Keep only a bounded, local copy for re-entry from the gallery. The file
// URL is released even when decoding fails or the operation is superseded.
export const galleryBytes = 64 * 1024 ** 2
export async function localArtwork(file, id, remaining = galleryBytes) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw Error('请选择 JPG、PNG 或 WebP 图片')
  if (file.size > 64 * 1024 ** 2) throw Error('图片超过 64 MiB，请缩小后导入')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(Error('这张图片无法解码，请更换文件'))
      image.src = url
    })
    if (image.width * image.height > 48_000_000) throw Error('图片超过 4800 万像素，请缩小后导入')
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 768 / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * ratio))
    canvas.height = Math.max(1, Math.round(image.height * ratio))
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let visible = false
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] >= 64) {
        visible = true
        break
      }
    }
    if (!visible) throw Error('图片没有可见内容，请更换文件')
    const copy = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!copy) throw Error('无法保存画作，请重试')
    if (copy.size > remaining) throw Error('本地画廊已满，刷新页面可清空导入记录')
    return {
      id, bytes: copy.size, url: URL.createObjectURL(copy),
      title: file.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Untitled',
      zh: '本地画作',
      views: ['正面构图', '左侧纵深', '背面补绘', '右侧纵深'],
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

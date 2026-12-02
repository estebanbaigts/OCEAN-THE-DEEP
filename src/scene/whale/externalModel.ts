/**
 * Looks for an artist-made model at `public/models/<name>.glb`. When present it
 * replaces the procedural animal. Dev servers answer unknown paths with HTML, so
 * the content type is checked as well as the status.
 */
export async function findExternalModel(name: string): Promise<string | null> {
  const url = `${import.meta.env.BASE_URL}models/${name}.glb`
  try {
    const response = await fetch(url, { method: 'HEAD' })
    const type = response.headers.get('content-type') ?? ''
    return response.ok && !type.includes('text/html') ? url : null
  } catch {
    return null
  }
}

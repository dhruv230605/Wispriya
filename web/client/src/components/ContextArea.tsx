import { useRef, useState } from 'react'
import type { SetupBody } from '../lib/api'
import { blobToBase64, fileToJpegBase64 } from '../lib/image'

export function ContextArea({ busy, onSetup, onError }: {
  busy: boolean; onSetup: (b: SetupBody) => Promise<void>; onError: (m: string) => void
}) {
  const [text, setText] = useState('')
  const [recording, setRecording] = useState(false)
  const recRef = useRef<MediaRecorder | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const saveText = async () => {
    const t = text.trim()
    if (!t) return
    await onSetup({ text: t })
    setText('')
  }

  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    try { await onSetup({ imageBase64: await fileToJpegBase64(f), imageMime: 'image/jpeg' }) }
    catch (e) { onError(e instanceof Error ? e.message : 'Photo failed') }
    if (fileRef.current) fileRef.current.value = ''
  }

  const toggleDictate = async () => {
    if (recording) { recRef.current?.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : ''
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      const chunks: Blob[] = []
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        setRecording(false)
        const blob = new Blob(chunks, { type: 'audio/webm' })
        await onSetup({ audioBase64: await blobToBase64(blob), audioMime: 'audio/webm' })
      }
      recRef.current = rec
      rec.start()
      setRecording(true)
    } catch (e) {
      onError('Microphone unavailable: ' + (e instanceof Error ? e.message : String(e)))
    }
  }

  return (
    <section className="card flex flex-col gap-3" aria-label="Your context">
      <h2 className="m-0 text-lg">Tell me about you (optional)</h2>
      <div className="flex gap-2">
        <input className="input" data-testid="context-text" aria-label="Context text" value={text}
          placeholder="I'm Rahul, token 46" onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') void saveText() }} />
        <button className="btn btn-primary" data-testid="context-save" aria-label="Save context"
          disabled={busy || !text.trim()} onClick={() => void saveText()}>Save</button>
      </div>
      <div className="flex gap-2">
        <button className="btn flex-1" data-testid="context-photo" aria-label="Photograph a ticket or boarding pass"
          disabled={busy} onClick={() => fileRef.current?.click()}>Photo</button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden
          aria-label="Photo file" onChange={e => void onPhoto(e.target.files?.[0])} />
        <button className={'btn flex-1 ' + (recording ? 'btn-danger' : '')} data-testid="context-dictate"
          aria-label={recording ? 'Stop dictation' : 'Dictate context'} aria-pressed={recording}
          disabled={busy && !recording} onClick={() => void toggleDictate()}>
          {recording ? 'Stop dictating' : 'Dictate'}
        </button>
      </div>
      {busy && <p className="muted m-0" role="status">Understanding...</p>}
    </section>
  )
}

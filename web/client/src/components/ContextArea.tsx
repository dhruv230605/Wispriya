import { useRef, useState } from 'react'
import type { SetupBody } from '../lib/api'
import { blobToBase64, fileToJpegBase64 } from '../lib/image'
import { Icon } from './Icons'
import { useT } from '../lib/i18n'

/** "Tell me about it": one input bar. Speak (mic ball), type, or snap a ticket. */
export function ContextArea({ busy, onSetup, onError }: {
  busy: boolean; onSetup: (b: SetupBody) => Promise<void>; onError: (m: string) => void
}) {
  const t = useT()
  const [text, setText] = useState('')
  const [recording, setRecording] = useState(false)
  const recRef = useRef<MediaRecorder | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const saveText = async () => {
    const t = text.trim()
    if (!t) return
    setText('')
    await onSetup({ text: t })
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

  const hasText = text.trim().length > 0

  return (
    <section className="section" aria-label={t('tellTitle')}>
      <div className="section-head">
        <h2 className="section-title">{t('tellTitle')}</h2>
        <span className="section-meta">{busy ? t('understanding') : t('optional')}</span>
      </div>
      <div className="composer">
        <button className="icon-btn" data-testid="context-photo" aria-label={t('snapTicket')}
          disabled={busy || recording} onClick={() => fileRef.current?.click()}>
          <Icon name="camera" size={22} />
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden
          aria-label="Photo file" onChange={e => void onPhoto(e.target.files?.[0])} />
        {recording ? (
          <span className="flex-1 flex items-center gap-3 px-1 font-semibold" role="status">
            <span className="live-dot" />{t('speakingNow')}
          </span>
        ) : (
          <input data-testid="context-text" aria-label={t('tellTitle')} value={text}
            placeholder={t('tellPlaceholder')} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') void saveText() }} />
        )}
        {busy && !recording && <span className="spinner" aria-hidden="true" />}
        {hasText && !recording ? (
          <button className="send-btn" data-testid="context-save" aria-label={t('save')} disabled={busy} onClick={() => void saveText()}>
            <Icon name="up" size={22} stroke={2.5} />
          </button>
        ) : (
          <button className={'send-btn mic-ball' + (recording ? ' rec' : '')} data-testid="context-dictate"
            aria-label={recording ? t('finishSpeaking') : t('speakInstead')} aria-pressed={recording}
            disabled={busy && !recording} onClick={() => void toggleDictate()}>
            {recording ? <span className="stop-square" /> : <Icon name="mic" size={22} stroke={2.3} />}
          </button>
        )}
      </div>
    </section>
  )
}

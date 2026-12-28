import React, { useEffect, useRef, useState } from 'react'
import packageInfo from '../package.json'

const posterPath = './assets/reference-poster.jpg'
const appVersion = packageInfo.version

function Icon({ name, size = 16 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  }
  const icons = {
    play: <svg {...common}><path d="M8 5.5v13l10-6.5z" /></svg>,
    link: <svg {...common}><path d="M10 13.5a4 4 0 0 0 5.6.4l2.1-2.1a4 4 0 0 0-5.6-5.6l-1.2 1.2" /><path d="M14 10.5a4 4 0 0 0-5.6-.4l-2.1 2.1a4 4 0 0 0 5.6 5.6l1.2-1.2" /></svg>,
    download: <svg {...common}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>,
    folder: <svg {...common}><path d="M3 7.5h6l2 2h10v9H3z" /><path d="M3 7.5V5h7l2 2" /></svg>,
    mic: <svg {...common}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" /></svg>,
    globe: <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg>,
    sun: <svg {...common}><circle cx="12" cy="12" r="3.5" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
    file: <svg {...common}><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5" /></svg>,
    refresh: <svg {...common}><path d="M20 6v5h-5" /><path d="M18.1 15a7 7 0 1 1-.8-7.8L20 11" /></svg>,
    clipboard: <svg {...common}><rect x="7" y="4" width="10" height="16" rx="2" /><path d="M9 4V2h6v2M10 9h4M10 13h4" /></svg>,
  }
  return icons[name] || null
}

function App() {
  const [now, setNow] = useState(new Date())
  const [url, setUrl] = useState('')
  const [destination, setDestination] = useState('/Users/aistore/Desktop/revads')
  const [quality, setQuality] = useState('720')
  const [mp3Quality, setMp3Quality] = useState('192')
  const [fetching, setFetching] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [converting, setConverting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [progressStatus, setProgressStatus] = useState('Ready')
  const [savedText, setSavedText] = useState('')
  const [hasSavedMedia, setHasSavedMedia] = useState(false)
  const [hasFetchedMedia, setHasFetchedMedia] = useState(false)
  const [hasDownloadedMedia, setHasDownloadedMedia] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [sourcePath, setSourcePath] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [poster, setPoster] = useState('')
  const [metadata, setMetadata] = useState(null)
  const [statusMessage, setStatusMessage] = useState('')
  const [lightMode, setLightMode] = useState(false)
  const [showSites, setShowSites] = useState(false)
  const [showDeveloper, setShowDeveloper] = useState(false)
  const [posterModal, setPosterModal] = useState('')
  const [showSupport, setShowSupport] = useState(true)
  const [updateState, setUpdateState] = useState({
    visible: false,
    type: 'idle',
    version: '',
    percent: 0,
    status: '',
    error: '',
  })
  const [updateDownloading, setUpdateDownloading] = useState(false)
  const videoRef = useRef(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!window.videoStudio?.onDownloadProgress) return
    return window.videoStudio.onDownloadProgress((payload) => {
      setProgress(Math.max(0, Math.min(100, payload.percent)))
      setProgressStatus(payload.status)
      if (payload.percent >= 100) setDownloading(false)
    })
  }, [])

  useEffect(() => {
    if (!window.videoStudio?.onUpdateStatus) return
    return window.videoStudio.onUpdateStatus((payload) => {
      const type = payload?.type || 'idle'
      if (type === 'update-download-progress') {
        setUpdateDownloading(true)
      } else if (type === 'update-downloaded' || type === 'update-error') {
        setUpdateDownloading(false)
      } else if (type === 'update-not-available') {
        setUpdateDownloading(false)
      }

      setUpdateState({
        visible: type === 'update-available'
          || type === 'update-download-progress'
          || type === 'update-downloaded'
          || type === 'update-error'
          || type === 'checking-for-update',
        type,
        version: payload?.version || '',
        percent: Math.max(0, Math.min(100, Number(payload?.percent || 0))),
        status: payload?.status || '',
        error: payload?.error || '',
      })
    })
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('light-mode', lightMode)
  }, [lightMode])

  useEffect(() => {
    let cancelled = false
    const unsubscribe = window.videoStudio?.onSupportRequested?.(() => {
      setShowSupport(true)
    })
    const checkSupport = async () => {
      if (window.videoStudio?.shouldShowSupport) {
        const markerShown = await window.videoStudio.shouldShowSupport()
        if (!cancelled && !markerShown) {
          setShowSupport(false)
        }
      }
    }
    checkSupport()
    return () => {
      cancelled = true
      if (typeof unsubscribe === 'function') unsubscribe()
    }
  }, [])

  const closeSupport = () => {
    try {
      window.localStorage.setItem('sn-support-welcome-seen', 'true')
    } catch {
      // The dialog can still be dismissed without local persistence.
    }
    if (window.videoStudio?.acknowledgeSupport) {
      window.videoStudio.acknowledgeSupport()
    }
    setShowSupport(false)
  }

  const formatDuration = (seconds) => {
    if (!seconds) return '0:00'
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    if (hours) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    return `${minutes}:${String(secs).padStart(2, '0')}`
  }

  const handleFetch = async () => {
    const linkCount = url
      .split(/[\n\r\s]+/)
      .filter((value) => /^https?:\/\//i.test(value.trim()))
      .length
    if (linkCount > 1) {
      setStatusMessage('Use only one direct video link at a time')
      return
    }
    if (/([?&]list=|\/playlist[/?]|\/channel[/?]|\/@[^/]+\/videos)/i.test(url)) {
      setStatusMessage('Playlist or channel links are not supported. Paste one direct video link.')
      return
    }
    setFetching(true)
    setStatusMessage('Fetching video metadata...')
    try {
      if (window.videoStudio?.fetchMetadata) {
        const result = await window.videoStudio.fetchMetadata(url)
        if (!result.ok) throw new Error(result.error)
        setHasFetchedMedia(true)
        setMetadata({
          title: result.title,
          duration: formatDuration(result.duration),
        })
        if (result.thumbnail) setPoster(result.thumbnail)
        setStatusMessage('Metadata loaded')
      } else {
        await new Promise((resolve) => setTimeout(resolve, 750))
        setMetadata({
          title: 'Media preview · Ready to fetch',
          duration: '8:34',
        })
        setStatusMessage('Open in the Electron app for live metadata')
      }

    } catch (error) {
      setStatusMessage(error.message)
    } finally {
      setFetching(false)
    }
  }

  const handlePasteLink = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text?.trim()) {
        setUrl(text.trim())
        setStatusMessage('Link pasted')
      } else {
        setStatusMessage('Clipboard is empty')
      }
    } catch {
      setStatusMessage('Paste permission is unavailable')
    }
  }

  const handleRefresh = () => {
    setUrl('')
    setMetadata(null)
    setPoster('')
    setSourcePath('')
    setPreviewUrl('')
    setSelectedFile(null)
    setProgress(0)
    setProgressStatus('Ready')
    setSavedText('')
    setHasSavedMedia(false)
    setHasFetchedMedia(false)
    setHasDownloadedMedia(false)
    setStatusMessage('Cleared')
  }

  const handleBrowse = async () => {
    if (!window.videoStudio?.selectFolder) {
      setStatusMessage('Folder selection is available in the desktop app')
      return
    }
    const selected = await window.videoStudio.selectFolder()
    if (selected) {
      setDestination(selected)
      setStatusMessage(`Save destination: ${selected}`)
    }
  }

  const handleOpenFolder = async () => {
    if (!window.videoStudio?.openFolder) {
      setStatusMessage('Open folder is available in the desktop app')
      return
    }
    const result = await window.videoStudio.openFolder(destination)
    if (!result.ok) setStatusMessage(result.error)
  }

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    let filePath = file.path || ''
    if (!filePath && window.videoStudio?.getFilePath) {
      try {
        filePath = window.videoStudio.getFilePath(file)
      } catch {
        filePath = ''
      }
    }
    setSourcePath(filePath)
    setPreviewUrl('')
    setPoster('./assets/angkor-wat.jpg')
    setQuality('mp3-auto')
    setMp3Quality('auto')
    setHasFetchedMedia(true)
    setHasDownloadedMedia(true)
    setMetadata({ title: file.name.replace(/\.[^.]+$/, ''), duration: 'Local file' })
    setStatusMessage(filePath ? `Selected ${file.name}` : `Selected ${file.name} for preview`)
  }

  const handleDownload = async () => {
    setProgress(1)
    setProgressStatus('Starting')
    setDownloading(true)
    setStatusMessage('')
    setSavedText('')
    try {
      if (!window.videoStudio?.downloadVideo) {
        await new Promise((resolve) => setTimeout(resolve, 500))
        throw new Error('Desktop download requires the Electron app')
      }
      const result = await window.videoStudio.downloadVideo({ url, destination, quality })
      if (!result.ok) throw new Error(result.error)
      setSourcePath(result.filePath || '')
      if (result.filePath) {
        setPreviewUrl(result.filePath.startsWith('/') ? `file://${result.filePath}` : `file:///${result.filePath.replace(/\\/g, '/')}`)
      }
      setProgress(100)
      setProgressStatus('Finished')
      setSavedText(`Saved to ${destination}`)
      setHasSavedMedia(true)
      setHasDownloadedMedia(true)
      setStatusMessage('Download complete')
    } catch (error) {
      setProgressStatus('Failed')
      setStatusMessage(error.message)
    } finally {
      setDownloading(false)
    }
  }

  const handleConvert = async () => {
    setConverting(true)
    setStatusMessage('')
    try {
      if (!window.videoStudio?.convertMp3) {
        await new Promise((resolve) => setTimeout(resolve, 700))
        throw new Error('MP3 conversion requires the Electron app')
      }
      const result = await window.videoStudio.convertMp3({
        sourcePath,
        destination,
        quality: mp3Quality,
      })
      if (!result.ok) throw new Error(result.error)
      setSavedText(`MP3 saved to ${result.output}`)
      setHasSavedMedia(true)
      setStatusMessage('MP3 conversion complete')
    } catch (error) {
      setStatusMessage(error.message)
    } finally {
      setConverting(false)
    }
  }

  const handleCheckUpdate = async () => {
    setUpdateState((current) => ({
      ...current,
      visible: true,
      type: 'checking-for-update',
      status: 'Checking for updates...',
      error: '',
    }))
    if (!window.videoStudio?.checkForUpdate) {
      setUpdateState({
        visible: true,
        type: 'update-error',
        percent: 0,
        status: 'Update check unavailable',
        error: 'Open the packaged desktop app to check for updates.',
        version: '',
      })
      return
    }
    const result = await window.videoStudio.checkForUpdate()
    if (!result?.ok && result?.error) {
      setUpdateState((current) => ({
        ...current,
        visible: true,
        type: 'update-error',
        status: 'Update check failed',
        error: result.error,
      }))
    }
  }

  const handleDownloadUpdate = async () => {
    if (updateDownloading || updateState.type === 'update-downloaded') return
    setUpdateDownloading(true)
    setUpdateState((current) => ({
      ...current,
      visible: true,
      type: 'update-download-progress',
      percent: 0,
      status: 'Starting update download',
      error: '',
    }))
    if (!window.videoStudio?.downloadUpdate) {
      setUpdateDownloading(false)
      setUpdateState((current) => ({
        ...current,
        type: 'update-error',
        status: 'Update download unavailable',
        error: 'Open the packaged desktop app to download updates.',
      }))
      return
    }
    const result = await window.videoStudio.downloadUpdate()
    if (!result?.ok && result?.error) {
      setUpdateDownloading(false)
      setUpdateState((current) => ({
        ...current,
        type: 'update-error',
        status: 'Update download failed',
        error: result.error,
      }))
    }
  }

  const handleInstallUpdate = async () => {
    if (!window.videoStudio?.installUpdate) {
      setUpdateState((current) => ({
        ...current,
        type: 'update-error',
        status: 'Restart unavailable',
        error: 'Open the packaged desktop app to install updates.',
      }))
      return
    }
    const result = await window.videoStudio.installUpdate()
    if (!result?.ok && result?.error) {
      setUpdateState((current) => ({
        ...current,
        type: 'update-error',
        status: 'Restart failed',
        error: result.error,
      }))
    }
  }

  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  const date = now.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><Icon name="play" size={15} /></span>
          <span>SN-Downloads-video-KH-free</span>
        </div>
        <nav className="steps" aria-label="Workflow">
          <button className="step active" type="button" onClick={() => document.querySelector('.download-panel')?.scrollIntoView({ block: 'nearest' })}><b><Icon name="link" size={14} /></b>Fetch</button>
          <button className="step active" type="button" onClick={() => document.querySelector('.quality-download-row')?.scrollIntoView({ block: 'nearest' })}><b><Icon name="download" size={14} /></b>Download</button>
        </nav>
        <div className="header-right">
          <div className="clock">
            <strong>{time}</strong>
            <span>{date}</span>
          </div>
          <div className="sites-wrap">
            <button className="header-button" type="button" onClick={() => setShowSites((value) => !value)} aria-expanded={showSites}>
              <Icon name="globe" size={13} />Sites
            </button>
            {showSites && (
              <div className="sites-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => { setUrl('https://www.youtube.com/watch?v='); setShowSites(false) }}>YouTube</button>
                <button type="button" role="menuitem" onClick={() => { setUrl('https://vimeo.com/'); setShowSites(false) }}>Vimeo</button>
                <button type="button" role="menuitem" onClick={() => { setUrl('https://'); setShowSites(false) }}>Direct URL</button>
              </div>
            )}
          </div>
          <button className="header-button" type="button" onClick={() => setLightMode((value) => !value)} title="Toggle theme">
            <Icon name="sun" size={14} />{lightMode ? 'Dark' : 'Light'}
          </button>
        </div>
      </header>

      {updateState.visible && (
        <aside className={`update-banner update-${updateState.type}`} role="status" aria-live="polite">
          <div className="update-banner-copy">
            <strong>
              {updateState.type === 'update-available'
                ? `Update available${updateState.version ? ` · v${updateState.version}` : ''}`
                : updateState.type === 'update-downloaded'
                  ? `Ready to install${updateState.version ? ` · v${updateState.version}` : ''}`
                  : updateState.type === 'update-error'
                    ? 'Update failed'
                    : updateState.status || 'Checking for updates'}
            </strong>
            <span>
              {updateState.type === 'update-error'
                ? updateState.error
                : updateState.type === 'update-download-progress'
                  ? `${Math.round(updateState.percent)}% downloaded`
                  : updateState.status}
            </span>
            {updateState.type === 'update-download-progress' && (
              <div className="update-progress-track" aria-label={`Update download ${Math.round(updateState.percent)}%`}>
                <div className="update-progress-fill" style={{ width: `${updateState.percent}%` }} />
              </div>
            )}
          </div>
          <div className="update-actions">
            {updateState.type === 'update-available' && (
              <button className="button update-primary" type="button" onClick={handleDownloadUpdate} disabled={updateDownloading}>
                <Icon name="download" size={14} />Update now
              </button>
            )}
            {updateState.type === 'update-downloaded' && (
              <button className="button update-primary" type="button" onClick={handleInstallUpdate}>
                Restart &amp; install
              </button>
            )}
            {updateState.type === 'update-error' && (
              <button className="button update-secondary" type="button" onClick={handleCheckUpdate}>Retry</button>
            )}
            {(updateState.type === 'update-not-available'
              || updateState.type === 'checking-for-update'
              || updateState.type === 'update-error') && (
              <button
                className="update-dismiss"
                type="button"
                onClick={() => setUpdateState((current) => ({ ...current, visible: false }))}
                aria-label="Dismiss update status"
              >
                ×
              </button>
            )}
          </div>
        </aside>
      )}

      <section className="workspace">
        <article className="panel download-panel">
          <div className="panel-heading">
            <h2><span className="heading-icon red"><Icon name="link" size={15} /></span>Download Video</h2>
            <span className={hasSavedMedia ? 'saved-badge' : hasFetchedMedia ? 'saved-badge ready-badge max-badge' : 'saved-badge ready-badge'}>
              {hasSavedMedia ? 'Saved' : hasFetchedMedia ? '1080p max' : 'Ready'}
            </span>
          </div>

          <div className="fetch-row">
            <input
              className="text-input"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              aria-label="Video URL"
              placeholder="Paste one direct video link only — YouTube, TikTok, Facebook, Instagram..."
              spellCheck="false"
            />
          </div>
          <div className="fetch-actions">
            <button className="button paste-button" type="button" onClick={handlePasteLink} title="Paste link">
              <Icon name="clipboard" size={14} />Paste
            </button>
            <button className="button refresh-button" type="button" onClick={handleRefresh} title="Refresh">
              <Icon name="refresh" size={14} />
              <span>Refresh</span>
            </button>
            <button className="button primary fetch-button" type="button" onClick={handleFetch} disabled={fetching}>
              {fetching ? 'Fetching...' : 'Fetch video'}
            </button>
          </div>

          <label className="upload-row">
            <span>Upload a video or audio file to convert to MP3 only</span>
            <input type="file" accept="video/*,audio/*" onChange={handleFile} />
            {selectedFile && <small>{selectedFile.name}</small>}
          </label>

          <label className="field-label" htmlFor="destination">Save to</label>
          <div className="destination-row">
            <input
              id="destination"
              className="text-input"
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              spellCheck="false"
            />
            <button className="button secondary" type="button" onClick={handleBrowse}>
              <Icon name="folder" size={15} />Browse...
            </button>
            <button className="button secondary open-folder" type="button" onClick={handleOpenFolder}>Open folder</button>
          </div>

          {metadata && (
          <div className="metadata-card">
            <button
              className="thumbnail-button"
              type="button"
              onClick={() => setPosterModal(poster || './assets/reference-thumbnail.jpg')}
              aria-label="Open poster"
            >
              <img className="thumbnail" src={poster || './assets/reference-thumbnail.jpg'} alt="" />
            </button>
            <div className="metadata-copy">
              <strong title={metadata.title}>{metadata.title}</strong>
              <span className="duration">{metadata.duration}</span>
              <div className="quality-chips" aria-label="Available qualities">
                {[1080, 720, 480, 360, 240].map((item) => (
                  <button
                    className={quality === String(item) ? 'chip selected' : 'chip'}
                    type="button"
                    key={item}
                    onClick={() => setQuality(String(item))}
                  >
                    {item}p
                  </button>
                ))}
              </div>
            </div>
          </div>
          )}

          {hasFetchedMedia ? (
          <>
          <div className="quality-download-row">
            <label>
              <span>Quality</span>
              <select value={quality} onChange={(event) => setQuality(event.target.value)}>
                <option value="mp3-auto">MP3 · Auto</option>
                <option value="1080">1080p</option>
                <option value="720">720p</option>
                <option value="480">480p</option>
                <option value="360">360p</option>
                <option value="240">240p</option>
              </select>
            </label>
            <button className="button primary download-button" type="button" onClick={handleDownload} disabled={downloading}>
              <Icon name="download" size={15} />{downloading ? 'Downloading...' : quality === 'mp3-auto' ? 'Download MP3' : 'Download'}
            </button>
          </div>

          <div className="progress-copy">
            <span>{progressStatus}</span>
            <span>{progress}% · 17.15MB/s · ETA 00:00</span>
          </div>
          <div className="progress-track" aria-label={`Download progress ${progress}%`}>
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          </>
          ) : (
            <div className="empty-download-state">Fetch a video to choose its quality and start the download.</div>
          )}

          {savedText && (
            <div className="saved-result">
              {savedText}
            </div>
          )}

          {hasDownloadedMedia && (
          <div className="convert-row">
            <label>
              <span>MP3 quality</span>
              <select value={mp3Quality} onChange={(event) => setMp3Quality(event.target.value)}>
                <option value="auto">Auto</option>
                <option value="320">320k</option>
                <option value="192">192k</option>
                <option value="128">128k</option>
              </select>
            </label>
            <button className="button convert-button" type="button" onClick={handleConvert} disabled={converting}>
              <Icon name="file" size={15} />{converting ? 'Converting...' : 'Convert to MP3'}
            </button>
          </div>
          )}
          {statusMessage && <div className="status-line">{statusMessage}</div>}
        </article>

        <article className="panel preview-panel">
          <div className="panel-heading preview-heading">
            <h2><span className="heading-icon cyan"><Icon name="play" size={15} /></span>Preview</h2>
          </div>
          <div className="video-frame">
            {sourcePath && previewUrl ? (
              <video ref={videoRef} controls src={previewUrl} poster={posterPath} />
            ) : (
              <div className="sunset-preview">
                <img src="./assets/angkor-wat.jpg" alt="Angkor Wat at sunset" />
                <div className="sunset-glow" />
                <span>Preview appears after download completes</span>
              </div>
            )}
          </div>
        </article>
      </section>

      <footer className="app-footer">
        <span>© 2026 SN-Downloads-video-KH-free v{appVersion} · សិទ្ធិគ្រប់រឿង (All rights reserved)</span>
        <div className="developer-credit">
          <span>Developed by</span>
          <button
            className="developer-badge"
            type="button"
            onClick={() => setShowDeveloper((value) => !value)}
            aria-expanded={showDeveloper}
          >
            Mr. Samnang
          </button>
        </div>
        {showDeveloper && (
          <div className="modal-backdrop" role="presentation" onClick={() => setShowDeveloper(false)}>
            <div className="developer-profile" role="dialog" aria-modal="true" aria-label="Mr. Samnang profile" onClick={(event) => event.stopPropagation()}>
              <button className="modal-close" type="button" onClick={() => setShowDeveloper(false)} aria-label="Close profile">×</button>
              <img className="profile-avatar" src="./assets/profile-mr-samnang.png" alt="Mr. Samnang" />
              <div className="profile-copy">
                <strong>Mr. Samnang</strong>
                <a href="tel:085290121">Phone: 085290121</a>
                <a href="https://t.me/downloadvideofrees" target="_blank" rel="noreferrer">Telegram: @downloadvideofrees</a>
                <a href="mailto:somsamnang01@gmail.com">Email: somsamnang01@gmail.com</a>
                <button className="profile-support-button" type="button" onClick={() => { setShowDeveloper(false); setShowSupport(true) }}>
                  Support developer · ABA QR
                </button>
                <button
                  className="profile-support-button uninstall-app-button"
                  type="button"
                  onClick={async () => {
                    if (window.videoStudio?.uninstallApp) {
                      const result = await window.videoStudio.uninstallApp()
                      if (!result.ok) setStatusMessage(result.error)
                    }
                  }}
                >
                  Uninstall app
                </button>
              </div>
            </div>
          </div>
        )}
      </footer>
      {posterModal && (
        <div className="modal-backdrop" role="presentation" onClick={() => setPosterModal('')}>
          <div className="poster-modal" role="dialog" aria-modal="true" aria-label="Poster preview" onClick={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={() => setPosterModal('')} aria-label="Close poster">×</button>
            <img src={posterModal} alt="Poster preview" />
          </div>
        </div>
      )}
      {showSupport && (
        <div className="modal-backdrop support-backdrop" role="presentation" onClick={closeSupport}>
          <div className="support-modal" role="dialog" aria-modal="true" aria-label="Support the developer" onClick={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={closeSupport} aria-label="Close support dialog">×</button>
            <div className="support-brand">ABA <span>QR</span></div>
            <div className="support-kicker">Support the developer</div>
            <h2>Thank you for installing</h2>
            <div className="support-qr-card">
              <div className="support-name">SAMNANG SOM</div>
              <img src="./assets/aba-qr.jpg" alt="ABA QR code" />
            </div>
            <div className="support-accounts">
              <div><span>KHR account</span><strong>005 787 170</strong></div>
              <div><span>USD account</span><strong>003 711 724</strong></div>
            </div>
            <button className="support-thanks" type="button" onClick={closeSupport}>Thank you</button>
          </div>
        </div>
      )}
    </main>
  )
}

export default App

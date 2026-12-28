const { app, BrowserWindow, dialog, ipcMain, shell, Notification } = require('electron')
const path = require('path')
const fs = require('fs')
const { spawn } = require('child_process')
const { autoUpdater } = require('electron-updater')

let mainWindow
let updateDownloadStarted = false
let updateDownloaded = false
const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
      if (commandLine.some((argument) => argument === '--show-support' || argument === '--force-support')) {
        mainWindow.webContents.send('show-support')
      }
    }
  })
}

const extraPaths = process.platform === 'win32'
  ? [
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'),
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'Python', 'Scripts'),
      process.env.APPDATA && path.join(process.env.APPDATA, 'Python', 'Scripts'),
      process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'ffmpeg', 'bin'),
      'C:\\ffmpeg\\bin',
      'C:\\ProgramData\\chocolatey\\bin',
    ]
  : [
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/Library/Frameworks/Python.framework/Versions/3.11/bin',
      '/Library/Frameworks/Python.framework/Versions/3.12/bin',
      '/Library/Frameworks/Python.framework/Versions/3.13/bin',
    ]

process.env.PATH = [
  process.env.PATH || '',
  ...extraPaths,
].filter(Boolean).join(path.delimiter)

function resolveExecutable(command) {
  const bundledRoot = path.join(process.resourcesPath || app.getAppPath(), 'tools', process.platform === 'win32' ? 'windows' : 'macos')
  const bundledNames = {
    'yt-dlp': process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp',
    ffmpeg: process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
  }
  if (bundledNames[command]) {
    const bundled = path.join(bundledRoot, bundledNames[command])
    if (fs.existsSync(bundled)) return bundled
  }

  if (process.platform === 'win32') {
    const directRoots = extraPaths.filter(Boolean)
    for (const directory of directRoots) {
      const candidate = path.join(directory, `${command}.exe`)
      if (fs.existsSync(candidate)) return candidate
    }

    const home = process.env.USERPROFILE
    const localAppData = process.env.LOCALAPPDATA
    const appData = process.env.APPDATA
    const searchRoots = []
    if (home) {
      searchRoots.push(path.join(home, 'scoop', 'shims'))
    }
    if (localAppData) {
      searchRoots.push(path.join(localAppData, 'Microsoft', 'WinGet', 'Links'))
      searchRoots.push(path.join(localAppData, 'Programs', 'Python'))
    }
    if (appData) {
      searchRoots.push(path.join(appData, 'Python'))
    }

    for (const searchRoot of searchRoots) {
      if (!fs.existsSync(searchRoot)) continue
      const pending = [searchRoot]
      while (pending.length) {
        const directory = pending.shift()
        const candidate = path.join(directory, `${command}.exe`)
        if (fs.existsSync(candidate)) return candidate
        try {
          for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            if (entry.isDirectory()) pending.push(path.join(directory, entry.name))
          }
        } catch {
          break
        }
      }
    }
  }

  for (const directory of process.env.PATH.split(path.delimiter).filter(Boolean)) {
    const candidate = path.join(directory, process.platform === 'win32' ? `${command}.exe` : command)
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: Number(process.env.APP_WIDTH) || 1240,
    height: Number(process.env.APP_HEIGHT) || 730,
    minWidth: 320,
    minHeight: 620,
    title: 'SN-Downloads-video-KH-free',
    titleBarStyle: 'hiddenInset',
    vibrancy: 'ultra-dark',
    backgroundColor: '#0b0b45',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  const startUrl = process.env.ELECTRON_START_URL
  if (startUrl) {
    mainWindow.loadURL(startUrl)
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.webContents.once('did-finish-load', () => {
    const shouldShow = process.argv.includes('--show-support')
      || process.argv.includes('--force-support')
      || ((process.platform === 'darwin' || process.platform === 'win32')
        && fs.existsSync(supportMarkerPath()))
      || ((process.platform === 'darwin' || process.platform === 'win32')
        && !fs.existsSync(supportAcknowledgedPath()))

    if (shouldShow) {
      mainWindow.webContents.send('show-support')
    }
  })
}

function sendProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('download-progress', payload)
  }
}

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updates:status', payload)
  }
}

function sendNativeUpdateNotification(title, body) {
  if (!Notification.isSupported()) return
  const notification = new Notification({
    title,
    body,
    silent: false,
  })
  notification.show()
}

async function checkForUpdates() {
  if (!app.isPackaged) {
    sendUpdateStatus({
      type: 'update-not-available',
      status: 'Updates are checked in the packaged app',
      version: app.getVersion(),
    })
    return { ok: false, error: 'Updates are checked in the packaged app.' }
  }

  try {
    await autoUpdater.checkForUpdates()
    return { ok: true }
  } catch (error) {
    const message = error?.message || 'Unable to check for updates'
    if (/no published versions|latest-mac|latest.yml|cannot find.*latest|404/i.test(message)) {
      sendUpdateStatus({
        type: 'update-not-available',
        status: 'You are using the latest version',
        version: app.getVersion(),
      })
      return { ok: true, noRelease: true }
    }
    sendUpdateStatus({
      type: 'update-error',
      status: 'Update check failed',
      error: message,
    })
    return { ok: false, error: error?.message || 'Unable to check for updates' }
  }
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ type: 'checking-for-update', status: 'Checking for updates...' })
  })

  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      type: 'update-available',
      status: 'A new update is available',
      version: info?.version || '',
    })
    sendNativeUpdateNotification(
      'SN-Downloads-video-KH-free update',
      `Version ${info?.version || ''} is available. Open the app and click Update Now.`,
    )
  })

  autoUpdater.on('update-not-available', (info) => {
    sendUpdateStatus({
      type: 'update-not-available',
      status: 'You are using the latest version',
      version: info?.version || app.getVersion(),
    })
  })

  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      type: 'update-download-progress',
      status: 'Downloading update',
      percent: Number(progress?.percent || 0),
      transferred: Number(progress?.transferred || 0),
      total: Number(progress?.total || 0),
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    updateDownloadStarted = false
    updateDownloaded = true
    sendUpdateStatus({
      type: 'update-downloaded',
      status: 'Update downloaded and ready to install',
      version: info?.version || '',
      percent: 100,
    })
    sendNativeUpdateNotification(
      'Update ready to install',
      `Version ${info?.version || ''} downloaded. Click Restart & Install.`,
    )
  })

  autoUpdater.on('error', (error) => {
    updateDownloadStarted = false
    const message = error?.message || 'Unable to update'
    if (/no published versions|latest-mac|latest.yml|cannot find.*latest|404/i.test(message)) {
      sendUpdateStatus({
        type: 'update-not-available',
        status: 'You are using the latest version',
        version: app.getVersion(),
      })
      return
    }
    sendUpdateStatus({
      type: 'update-error',
      status: 'Update failed',
      error: message,
    })
  })
}

function supportMarkerPath() {
  return path.join(path.dirname(process.execPath), '.show-aba-support')
}

function supportAcknowledgedPath() {
  return path.join(app.getPath('userData'), '.aba-support-acknowledged')
}

ipcMain.handle('support:should-show', () => {
  if (process.argv.includes('--show-support') || process.argv.includes('--force-support')) return true
  if (fs.existsSync(supportAcknowledgedPath())) return false
  if (process.platform === 'darwin' || process.platform === 'win32') return true
  if (fs.existsSync(supportMarkerPath())) return true
  return false
})

ipcMain.handle('support:acknowledge', () => {
  try {
    fs.rmSync(supportMarkerPath(), { force: true })
    fs.mkdirSync(app.getPath('userData'), { recursive: true })
    fs.writeFileSync(supportAcknowledgedPath(), '1')
  } catch {
    // The dialog can still be dismissed when marker cleanup fails.
  }
  return { ok: true }
})

ipcMain.handle('app:uninstall', async () => {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(path.dirname(process.execPath), 'Uninstall SN-Downloads-video-KH-free.exe'),
      path.join(path.dirname(process.execPath), 'Uninstall.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'SN-Downloads-video-KH-free', 'Uninstall SN-Downloads-video-KH-free.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'SN-Downloads-video-KH-free', 'Uninstall.exe'),
    ].filter(Boolean)

    let uninstaller = candidates.find((candidate) => fs.existsSync(candidate))
    if (!uninstaller) {
      const script = [
        '$roots = @("HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall","HKCU:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall")',
        'foreach($root in $roots) {',
        '  if(Test-Path $root) {',
        '    Get-ChildItem $root -ErrorAction SilentlyContinue | ForEach-Object {',
        '      $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue',
        '      if($p.DisplayName -like "*SN-Downloads-video-KH-free*" -and $p.UninstallString) { $p.UninstallString; break }',
        '    }',
        '  }',
        '}',
      ].join('; ')
      uninstaller = await new Promise((resolve) => {
        const result = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { shell: false })
        let stdout = ''
        result.stdout.on('data', (chunk) => { stdout += chunk.toString() })
        result.on('close', () => {
          const line = stdout.trim().split(/\r?\n/).find((value) => value.trim())
          if (!line) return resolve(null)
          const match = line.match(/^"([^"]+)"/)
          resolve(match ? match[1] : line.split(/\s+/)[0])
        })
        result.on('error', () => resolve(null))
      })
    }

    if (!uninstaller) {
      return { ok: false, error: 'Windows uninstaller was not found. Use Settings > Apps > SN-Downloads-video-KH-free > Uninstall.' }
    }

    const child = spawn(uninstaller, ['/S'], {
      detached: true,
      shell: false,
      stdio: 'ignore',
    })
    child.unref()
    setTimeout(() => app.quit(), 300)
    return { ok: true }
  }

  if (process.platform === 'darwin') {
    const appPath = app.getAppPath()
    const applicationPath = appPath.includes('.app/Contents/Resources/app.asar')
      ? appPath.split('.app/Contents/Resources/app.asar')[0] + '.app'
      : appPath
    const script = `sleep 1; osascript -e 'tell application "Finder" to move POSIX file "${applicationPath.replace(/"/g, '\\"')}" to trash'`
    spawn('/bin/sh', ['-c', script], { detached: true, stdio: 'ignore' }).unref()
    setTimeout(() => app.quit(), 300)
    return { ok: true }
  }

  return { ok: false, error: 'Uninstall is available only in the packaged app.' }
})

ipcMain.handle('updates:check', async () => checkForUpdates())

ipcMain.handle('updates:download', async () => {
  if (updateDownloaded) {
    return { ok: true, status: 'Update already downloaded' }
  }
  if (updateDownloadStarted) {
    return { ok: false, error: 'The update download is already in progress.' }
  }
  if (!app.isPackaged) {
    const error = 'Update downloads are available in the packaged app.'
    sendUpdateStatus({ type: 'update-error', status: 'Update unavailable', error })
    return { ok: false, error }
  }

  updateDownloadStarted = true
  sendUpdateStatus({ type: 'update-download-progress', status: 'Starting update download', percent: 0 })
  try {
    await autoUpdater.downloadUpdate()
    return { ok: true }
  } catch (error) {
    updateDownloadStarted = false
    const message = error?.message || 'Unable to download the update'
    sendUpdateStatus({ type: 'update-error', status: 'Update download failed', error: message })
    return { ok: false, error: message }
  }
})

ipcMain.handle('updates:install', async () => {
  if (!updateDownloaded) {
    const error = 'The update is not downloaded yet.'
    sendUpdateStatus({ type: 'update-error', status: 'Cannot install yet', error })
    return { ok: false, error }
  }

  try {
    autoUpdater.quitAndInstall(false, true)
    return { ok: true }
  } catch (error) {
    const message = error?.message || 'Unable to restart and install'
    sendUpdateStatus({ type: 'update-error', status: 'Install failed', error: message })
    return { ok: false, error: message }
  }
})

function commandExists(command) {
  return new Promise((resolve) => {
    resolve(Boolean(resolveExecutable(command)))
  })
}

function runYtDlp(args, onProgress) {
  return new Promise(async (resolve, reject) => {
    const executable = resolveExecutable('yt-dlp')
    if (!executable) {
      reject(new Error('yt-dlp is not installed. Install it with: brew install yt-dlp (macOS) or pip install yt-dlp (Windows)'))
      return
    }

    const child = spawn(executable, args, { shell: false, env: process.env })
    let stdout = ''
    let stderr = ''

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString()
      if (onProgress) onProgress(chunk.toString())
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
      if (onProgress) onProgress(chunk.toString())
    })
    child.on('error', (error) => reject(error))
    child.on('close', (code) => {
      if (code === 0) resolve(stdout)
      else reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`))
    })
  })
}

ipcMain.handle('folder:select', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose save destination',
    properties: ['openDirectory', 'createDirectory'],
  })
  if (result.canceled) return null
  return result.filePaths[0]
})

ipcMain.handle('folder:open', async (_event, folderPath) => {
  if (!folderPath) return { ok: false, error: 'No save destination selected' }
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath, { recursive: true })
  }
  const error = await shell.openPath(folderPath)
  return error ? { ok: false, error } : { ok: true }
})

ipcMain.handle('video:fetch', async (_event, url) => {
  url = typeof url === 'string' ? url.trim() : ''
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, error: 'Enter a valid http(s) video URL' }
  }
  try {
    let fallbackData = null
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
      const response = await fetch(oembedUrl)
      if (response.ok) {
        fallbackData = await response.json()
      }
    } catch {
      fallbackData = null
    }

    let data = null
    try {
      const json = await runYtDlp(['--dump-single-json', '--no-warnings', '--no-playlist', url])
      data = JSON.parse(json)
    } catch (ytDlpError) {
      if (!fallbackData) {
        throw ytDlpError
      }
    }
    const formats = (data?.formats || [])
      .filter((item) => item.height)
      .map((item) => item.height)
    const qualities = [...new Set(formats)].sort((a, b) => b - a).slice(0, 5)
    return {
      ok: true,
      title: data?.title || fallbackData?.title || 'Untitled video',
      duration: data?.duration || 0,
      thumbnail: data?.thumbnail || fallbackData?.thumbnail_url || '',
      uploader: data?.uploader || fallbackData?.author_name || '',
      qualities: qualities.length ? qualities : [1080, 720, 480, 360, 240],
    }
  } catch (error) {
    return { ok: false, error: error.message }
  }
})

ipcMain.handle('video:download', async (_event, options) => {
  const { destination, quality } = options
  const url = typeof options.url === 'string' ? options.url.trim() : ''
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, error: 'Enter a valid video URL before downloading' }
  }
  if (!destination) {
    return { ok: false, error: 'Choose a save destination' }
  }

  fs.mkdirSync(destination, { recursive: true })
  sendProgress({ percent: 1, status: 'Starting download' })

  try {
    const format = `bv*[height<=${quality}]+ba/b[height<=${quality}]/best`
    const outputTemplate = path.join(destination, '%(title)s [%(id)s].%(ext)s')
    const downloadArgs = quality === 'mp3-auto'
      ? [
          '--extract-audio',
          '--audio-format', 'mp3',
          '--audio-quality', '0',
          '--newline',
          '--progress',
          '--print', 'after_move:filepath',
          '-o', path.join(destination, '%(title)s [%(id)s].%(ext)s'),
          url,
        ]
      : [
          '-f', format,
          '--merge-output-format', 'mp4',
          '--newline',
          '--progress',
          '--print', 'after_move:filepath',
          '-o', outputTemplate,
          url,
        ]
    const output = await runYtDlp(downloadArgs, (text) => {
      const matches = [...text.matchAll(/(\d+(?:\.\d+)?)%/g)]
      if (matches.length) {
        const percent = Math.min(99, Math.max(1, Math.round(parseFloat(matches[matches.length - 1][1]))))
        sendProgress({ percent, status: 'Downloading' })
      }
    })
    sendProgress({ percent: 100, status: 'Completed' })
    const filePath = output.trim().split(/\r?\n/).filter(Boolean).pop() || ''
    return { ok: true, destination, filePath }
  } catch (error) {
    sendProgress({ percent: 0, status: 'Failed' })
    return { ok: false, error: error.message }
  }
})

ipcMain.handle('audio:convert', async (_event, options) => {
  const { sourcePath, destination, quality } = options
  if (!sourcePath) return { ok: false, error: 'Download a video or choose a source file first' }
  if (!fs.existsSync(sourcePath)) return { ok: false, error: 'Selected source file was not found' }
  const ffmpegExecutable = resolveExecutable('ffmpeg')
  if (!ffmpegExecutable) return { ok: false, error: 'ffmpeg is not installed. Install it with: brew install ffmpeg (macOS) or winget install Gyan.FFmpeg (Windows)' }

  fs.mkdirSync(destination || path.dirname(sourcePath), { recursive: true })
  const output = path.join(destination || path.dirname(sourcePath), `${path.parse(sourcePath).name}-${quality}.mp3`)

  return new Promise((resolve) => {
    const child = spawn(ffmpegExecutable, [
      '-y', '-i', sourcePath, '-vn', '-codec:a', 'libmp3lame',
      '-b:a', `${quality}k`, output,
    ], { shell: false })
    let stderr = ''
    child.stderr.on('data', (chunk) => { stderr += chunk.toString() })
    child.on('close', (code) => {
      resolve(code === 0
        ? { ok: true, output }
        : { ok: false, error: stderr.trim() || `ffmpeg exited with code ${code}` })
    })
  })
})


if (gotSingleInstanceLock) {
  app.whenReady().then(() => {
    createWindow()
    setupAutoUpdater()
    setTimeout(() => {
      checkForUpdates()
    }, 1800)
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    app.whenReady().then(createWindow)
  }
})

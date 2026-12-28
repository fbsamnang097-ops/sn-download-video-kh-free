const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const releaseDir = path.join(root, 'release')
const packageJsonPath = path.join(root, 'package.json')
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
const currentVersion = packageJson.version

if (!fs.existsSync(releaseDir)) {
  fs.mkdirSync(releaseDir, { recursive: true })
}

const msiWorkDir = path.join(releaseDir, '__msi-x64')
if (fs.existsSync(msiWorkDir)) {
  fs.rmSync(msiWorkDir, { recursive: true, force: true })
}

const keepNames = new Set([
  `SN-Downloads-video-KH-free-Setup-${currentVersion}.msi`,
  `SN-Downloads-video-KH-free-${currentVersion}.dmg`,
  `SN-Downloads-video-KH-free-${currentVersion}.pkg`,
  `SN-Downloads-video-KH-free-${currentVersion}-mac.zip`,
  'latest-mac.yml',
])

for (const entry of fs.readdirSync(releaseDir)) {
  if (entry.startsWith('.') || keepNames.has(entry)) continue

  if (
    /^SN-Downloads-video-KH-free(?:[- ]\S*|.*)\.(msi|exe|dmg|pkg|zip|blockmap)$/i.test(entry)
    || /^latest(?:-mac)?\.yml$/i.test(entry)
  ) {
    const target = path.join(releaseDir, entry)
    if (fs.existsSync(target)) fs.rmSync(target, { recursive: false, force: true })
  }
}

console.log(`Prepared release directory for v${currentVersion}`)

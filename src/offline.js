import fs from 'fs';
import path from 'path';

export class OfflineManager {
  constructor(cacheDir) {
    this.cacheDir = cacheDir;
    this.manifestPath = path.join(cacheDir, 'manifest.json');
    this.lockPath = path.join(cacheDir, 'lockfile.json');
  }

  saveManifest(manifest, resolved) {
    const data = {
      timestamp: new Date().toISOString(),
      manifest,
      resolved
    };

    fs.writeFileSync(this.manifestPath, JSON.stringify(data, null, 2));
  }

  loadManifest() {
    if (!fs.existsSync(this.manifestPath)) {
      throw new Error('No offline cache. Run `vibe install` online first.');
    }

    const data = JSON.parse(fs.readFileSync(this.manifestPath, 'utf-8'));
    return data;
  }

  saveLockfile(lockfile) {
    fs.writeFileSync(this.lockPath, JSON.stringify(lockfile, null, 2));
  }

  loadLockfile() {
    if (!fs.existsSync(this.lockPath)) {
      return null;
    }

    return JSON.parse(fs.readFileSync(this.lockPath, 'utf-8'));
  }

  isCached(name, version) {
    const tarPath = path.join(this.cacheDir, `${name}-${version}.tgz`);
    return fs.existsSync(tarPath);
  }

  getCachedTarball(name, version) {
    const tarPath = path.join(this.cacheDir, `${name}-${version}.tgz`);
    if (!fs.existsSync(tarPath)) {
      throw new Error(`${name}@${version} not in cache`);
    }
    return tarPath;
  }

  listCached() {
    if (!fs.existsSync(this.cacheDir)) return [];

    return fs.readdirSync(this.cacheDir)
      .filter(f => f.endsWith('.tgz'))
      .map(f => f.replace('.tgz', ''));
  }

  getStats() {
    const cached = this.listCached();
    const size = cached.reduce((sum, pkg) => {
      const tarPath = path.join(this.cacheDir, `${pkg}.tgz`);
      const stat = fs.statSync(tarPath);
      return sum + stat.size;
    }, 0);

    return {
      packages: cached.length,
      size: `${(size / 1024 / 1024).toFixed(2)} MB`,
      cached
    };
  }

  clean() {
    if (fs.existsSync(this.cacheDir)) {
      fs.rmSync(this.cacheDir, { recursive: true });
      console.log('✓ Cache cleared');
    }
  }
}

export class OfflineInstaller {
  constructor(offlineManager, installer) {
    this.offline = offlineManager;
    this.installer = installer;
  }

  async installFromCache(manifest, resolved) {
    const missing = [];

    for (const [name, info] of Object.entries(resolved)) {
      if (!this.offline.isCached(name, info.version)) {
        missing.push(`${name}@${info.version}`);
      }
    }

    if (missing.length > 0) {
      throw new Error(`Missing from cache: ${missing.join(', ')}`);
    }

    console.log('Installing from offline cache...');

    for (const [name, info] of Object.entries(resolved)) {
      const tarPath = this.offline.getCachedTarball(name, info.version);
      await this.installer.extract(tarPath, path.join(this.installer.nodeModules, name));
    }

    console.log('✓ Offline install complete');
  }
}

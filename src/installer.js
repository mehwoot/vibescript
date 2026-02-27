import fs from 'fs';
import path from 'path';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import fetch from 'node-fetch';
import tar from 'tar';
import crypto from 'crypto';

export class Installer {
  constructor(rootDir = process.cwd()) {
    this.rootDir = rootDir;
    this.nodeModules = path.join(rootDir, 'node_modules');
    this.cache = path.join(rootDir, '.vibe-cache');
    this.ensureDirs();
  }

  ensureDirs() {
    [this.nodeModules, this.cache].forEach(dir => {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    });
  }

  async install(resolved) {
    console.log(`Installing ${Object.keys(resolved).length} packages...`);

    for (const [name, info] of Object.entries(resolved)) {
      try {
        await this.installOne(name, info);
      } catch (e) {
        console.error(`✗ ${name}: ${e.message}`);
      }
    }

    console.log('✓ Install complete');
  }

  async installOne(name, info) {
    const cacheKey = `${name}-${info.version}`;
    const cachePath = path.join(this.cache, `${cacheKey}.tgz`);
    const installPath = path.join(this.nodeModules, name);

    // Skip if already installed
    if (fs.existsSync(installPath)) {
      console.log(`  ✓ ${name}@${info.version} (cached)`);
      return;
    }

    // Download or use cache
    if (!fs.existsSync(cachePath)) {
      console.log(`  ↓ ${name}@${info.version}`);
      await this.download(info.tarball, cachePath);
    }

    // Extract
    console.log(`  📦 ${name}`);
    await this.extract(cachePath, installPath);
  }

  async download(url, dest) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    await pipeline(response.body, createWriteStream(dest));
  }

  async extract(tarPath, dest) {
    fs.mkdirSync(dest, { recursive: true });
    
    await tar.x({
      file: tarPath,
      cwd: dest,
      strip: 1 // Remove 'package/' prefix
    });
  }

  async verify(tarPath, expectedHash) {
    const hash = crypto
      .createHash('sha256')
      .update(fs.readFileSync(tarPath))
      .digest('hex');

    return hash === expectedHash;
  }

  writeLockfile(resolved) {
    const lockfile = {
      timestamp: new Date().toISOString(),
      resolved
    };

    fs.writeFileSync(
      path.join(this.rootDir, 'vibe.lock'),
      JSON.stringify(lockfile, null, 2)
    );
  }
}

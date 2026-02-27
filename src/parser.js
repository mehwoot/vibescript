import fs from 'fs';
import path from 'path';

export class ManifestParser {
  constructor(rootDir = process.cwd()) {
    this.rootDir = rootDir;
    this.manifestPath = path.join(rootDir, 'vibe.json');
  }

  parse() {
    if (!fs.existsSync(this.manifestPath)) {
      throw new Error(`vibe.json not found at ${this.manifestPath}`);
    }

    const raw = fs.readFileSync(this.manifestPath, 'utf-8');
    const manifest = JSON.parse(raw);

    return {
      name: manifest.name || 'unnamed',
      version: manifest.version || '0.0.1',
      dependencies: this.parseDeps(manifest.dependencies || {}),
      devDependencies: this.parseDeps(manifest.devDependencies || {}),
      meta: {
        author: manifest.author,
        description: manifest.description,
        registry: manifest.registry || 'https://registry.npmjs.org'
      }
    };
  }

  parseDeps(deps) {
    return Object.entries(deps).map(([name, spec]) => ({
      name,
      spec,
      type: this.detectType(spec),
      parsed: this.parseSpec(spec)
    }));
  }

  detectType(spec) {
    if (spec.startsWith('git+')) return 'git';
    if (spec.startsWith('file:')) return 'local';
    if (spec.startsWith('http')) return 'url';
    return 'npm';
  }

  parseSpec(spec) {
    const type = this.detectType(spec);

    switch (type) {
      case 'git':
        return this.parseGit(spec);
      case 'local':
        return this.parseLocal(spec);
      case 'url':
        return { url: spec };
      default:
        return this.parseSemver(spec);
    }
  }

  parseGit(spec) {
    // git+https://github.com/user/repo.git#branch
    const match = spec.match(/git\+(.+?)(?:#(.+))?$/);
    return {
      url: match ? match[1] : spec,
      branch: match && match[2] ? match[2] : 'main'
    };
  }

  parseLocal(spec) {
    // file:../local-package
    return {
      path: spec.replace('file:', '')
    };
  }

  parseSemver(spec) {
    // ^1.2.3, ~1.2.3, >=1.0.0, latest, *
    return {
      version: spec,
      loose: spec === '*' || spec === 'latest'
    };
  }

  validate(manifest) {
    if (!manifest.name) throw new Error('name required');
    if (!Array.isArray(manifest.dependencies)) throw new Error('dependencies must be array');
    return true;
  }
}

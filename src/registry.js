import fetch from 'node-fetch';
import semver from 'semver';

export class RegistryFetcher {
  constructor(registryUrl = 'https://registry.npmjs.org') {
    this.registryUrl = registryUrl;
    this.cache = {};
  }

  async fetch(name, versionSpec) {
    if (this.cache[name]) return this.cache[name];

    try {
      const response = await fetch(`${this.registryUrl}/${name}`);
      const data = await response.json();

      this.cache[name] = data;
      return data;
    } catch (e) {
      throw new Error(`Failed to fetch ${name}: ${e.message}`);
    }
  }

  async resolve(name, versionSpec) {
    const pkg = await this.fetch(name);
    const versions = Object.keys(pkg.versions || {});

    // Handle loose specs
    if (versionSpec === '*' || versionSpec === 'latest') {
      return pkg['dist-tags'].latest;
    }

    // Semver resolution
    const matched = semver.maxSatisfying(versions, versionSpec);
    if (!matched) {
      throw new Error(`No version found for ${name}@${versionSpec}`);
    }

    return matched;
  }

  async resolveMany(deps) {
    const resolved = {};
    
    for (const dep of deps) {
      try {
        const version = await this.resolve(dep.name, dep.spec);
        resolved[dep.name] = {
          version,
          spec: dep.spec,
          tarball: this._getTarballUrl(dep.name, version)
        };
      } catch (e) {
        console.error(`⚠ ${dep.name}: ${e.message}`);
      }
    }

    return resolved;
  }

  _getTarballUrl(name, version) {
    return `${this.registryUrl}/${name}/-/${name}-${version}.tgz`;
  }
}

import semver from 'semver';

export class ConflictResolver {
  constructor(graph) {
    this.graph = graph;
    this.conflicts = [];
  }

  detect() {
    const nameToVersions = {};

    this.graph.nodes.forEach((node, id) => {
      if (!nameToVersions[node.name]) {
        nameToVersions[node.name] = [];
      }
      nameToVersions[node.name].push({
        version: node.version,
        id
      });
    });

    for (const [name, versions] of Object.entries(nameToVersions)) {
      if (versions.length > 1) {
        const compatible = this.checkCompatibility(name, versions);

        if (!compatible) {
          this.conflicts.push({
            package: name,
            versions: versions.map(v => v.version),
            severity: 'error'
          });
        } else {
          console.warn(`⚠ Multiple versions of ${name}, but compatible`);
        }
      }
    }

    return this.conflicts;
  }

  checkCompatibility(name, versions) {
    // Simple check: do versions satisfy each other's ranges?
    const versionStrs = versions.map(v => v.version);

    for (let i = 0; i < versionStrs.length; i++) {
      for (let j = i + 1; j < versionStrs.length; j++) {
        const v1 = versionStrs[i];
        const v2 = versionStrs[j];

        // If major versions differ, conflict
        if (semver.major(v1) !== semver.major(v2)) {
          return false;
        }
      }
    }

    return true;
  }

  resolve(strategy = 'latest') {
    if (strategy === 'latest') {
      return this.resolveLatest();
    } else if (strategy === 'oldest') {
      return this.resolveOldest();
    }

    throw new Error(`Unknown strategy: ${strategy}`);
  }

  resolveLatest() {
    const nameToVersions = {};
    const toRemove = new Set();

    this.graph.nodes.forEach((node, id) => {
      if (!nameToVersions[node.name]) {
        nameToVersions[node.name] = [];
      }
      nameToVersions[node.name].push({ version: node.version, id });
    });

    for (const [name, versions] of Object.entries(nameToVersions)) {
      if (versions.length > 1) {
        const sorted = versions.sort((a, b) =>
          semver.compare(b.version, a.version)
        );

        // Keep latest, remove rest
        for (let i = 1; i < sorted.length; i++) {
          toRemove.add(sorted[i].id);
          console.log(`Removing ${name}@${sorted[i].version} (keeping ${sorted[0].version})`);
        }
      }
    }

    toRemove.forEach(id => this.graph.nodes.delete(id));
    return this.graph;
  }

  resolveOldest() {
    // Similar but keeps oldest version
    const nameToVersions = {};
    const toRemove = new Set();

    this.graph.nodes.forEach((node, id) => {
      if (!nameToVersions[node.name]) {
        nameToVersions[node.name] = [];
      }
      nameToVersions[node.name].push({ version: node.version, id });
    });

    for (const [name, versions] of Object.entries(nameToVersions)) {
      if (versions.length > 1) {
        const sorted = versions.sort((a, b) =>
          semver.compare(a.version, b.version)
        );

        for (let i = 1; i < sorted.length; i++) {
          toRemove.add(sorted[i].id);
        }
      }
    }

    toRemove.forEach(id => this.graph.nodes.delete(id));
    return this.graph;
  }
}

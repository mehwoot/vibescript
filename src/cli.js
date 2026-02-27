#!/usr/bin/env node

import { ManifestParser } from './vibescript-parser.js';
import { RegistryFetcher } from './vibescript-registry.js';
import { Installer } from './vibescript-installer.js';
import { DependencyGraph } from './vibescript-graph.js';
import { ConflictResolver } from './vibescript-conflicts.js';
import { OfflineManager, OfflineInstaller } from './vibescript-offline.js';

async function main() {
  const cmd = process.argv[2];
  const offline = process.argv.includes('--offline');

  try {
    const parser = new ManifestParser();
    const manifest = parser.parse();

    switch (cmd) {
      case 'install':
      case 'i':
        await install(manifest, offline);
        break;

      case 'add':
        await add(manifest, process.argv[3]);
        break;

      case 'update':
        await update(manifest);
        break;

      case 'check':
        await check(manifest);
        break;

      case 'graph':
        await printGraph(manifest);
        break;

      case 'clean':
        clean();
        break;

      default:
        printHelp();
    }
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }
}

async function install(manifest, offline = false) {
  if (offline) {
    const offlineMgr = new OfflineManager('.vibe-cache');
    const installer = new Installer();
    const offlineInstaller = new OfflineInstaller(offlineMgr, installer);
    
    const cached = offlineMgr.loadManifest();
    await offlineInstaller.installFromCache(cached.manifest, cached.resolved);
    return;
  }

  const fetcher = new RegistryFetcher(manifest.meta.registry);
  const graph = new DependencyGraph();
  
  await graph.buildGraph(manifest.dependencies, fetcher);
  
  const resolver = new ConflictResolver(graph);
  const conflicts = resolver.detect();
  
  if (conflicts.length > 0) {
    console.log('\nConflict Resolution:');
    resolver.resolve('latest');
  }
  
  console.log('\nDependency Tree:');
  console.log(graph.printTree());
  
  const resolved = {};
  graph.nodes.forEach((node, id) => {
    resolved[node.name] = { version: node.version };
  });
  
  const installer = new Installer();
  await installer.install(resolved);
  
  const offlineMgr = new OfflineManager('.vibe-cache');
  offlineMgr.saveManifest(manifest, resolved);
  
  installer.writeLockfile(resolved);
  console.log('✓ Cached for offline use');
}

async function add(manifest, pkgName) {
  if (!pkgName) {
    throw new Error('Usage: vibe add <package-name>');
  }

  const fetcher = new RegistryFetcher(manifest.meta.registry);
  const version = await fetcher.resolve(pkgName, '*');

  manifest.dependencies.push({ name: pkgName, spec: `^${version}` });
  
  console.log(`✓ Added ${pkgName}@${version}`);
}

async function update(manifest) {
  const fetcher = new RegistryFetcher(manifest.meta.registry);
  const resolved = await fetcher.resolveMany(manifest.dependencies);

  const installer = new Installer();
  await installer.install(resolved);
  installer.writeLockfile(resolved);

  const offlineMgr = new OfflineManager('.vibe-cache');
  offlineMgr.saveManifest(manifest, resolved);
  
  console.log('✓ Updated');
}

async function check(manifest) {
  const fetcher = new RegistryFetcher(manifest.meta.registry);

  for (const dep of manifest.dependencies) {
    const pkg = await fetcher.fetch(dep.name);
    const latest = pkg['dist-tags'].latest;

    console.log(`${dep.name}@${dep.spec} → ${latest}`);
  }
}

async function printGraph(manifest) {
  const fetcher = new RegistryFetcher(manifest.meta.registry);
  const graph = new DependencyGraph();
  
  await graph.buildGraph(manifest.dependencies, fetcher);
  
  console.log('\nFull Dependency Graph:');
  console.log(graph.printTree());
  
  const conflicts = new ConflictResolver(graph).detect();
  if (conflicts.length > 0) {
    console.log('\n⚠ Conflicts detected:');
    conflicts.forEach(c => {
      console.log(`  ${c.package}: ${c.versions.join(', ')}`);
    });
  }
}

function clean() {
  const offlineMgr = new OfflineManager('.vibe-cache');
  offlineMgr.clean();
}

function printHelp() {
  console.log(`
VibeScript Dependency Manager

Commands:
  vibe install              Install deps from vibe.json
  vibe install --offline    Install from cache (no network)
  vibe add <pkg>            Add package
  vibe update               Update all deps
  vibe check                Check for updates
  vibe graph                Show dependency tree
  vibe clean                Clear cache
  `);
}

main();

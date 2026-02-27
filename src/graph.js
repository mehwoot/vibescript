export class DependencyGraph {
  constructor() {
    this.nodes = new Map();
    this.edges = new Map();
  }

  addNode(name, version) {
    const id = `${name}@${version}`;
    this.nodes.set(id, { name, version, deps: [] });
  }

  addEdge(from, to) {
    if (!this.edges.has(from)) this.edges.set(from, []);
    this.edges.get(from).push(to);
  }

  async buildGraph(manifest, fetcher) {
    const visited = new Set();
    const queue = [...manifest.dependencies];

    while (queue.length > 0) {
      const dep = queue.shift();
      const resolved = await fetcher.resolve(dep.name, dep.spec);
      const id = `${dep.name}@${resolved}`;

      if (visited.has(id)) continue;
      visited.add(id);

      this.addNode(dep.name, resolved);

      // Fetch nested dependencies
      const pkg = await fetcher.fetch(dep.name);
      const nested = pkg.versions[resolved].dependencies || {};

      for (const [name, spec] of Object.entries(nested)) {
        queue.push({ name, spec });
        this.addEdge(id, `${name}@${spec}`);
      }
    }

    return this;
  }

  getOrder() {
    // Topological sort for install order
    const visited = new Set();
    const order = [];

    const visit = (nodeId) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);

      const deps = this.edges.get(nodeId) || [];
      deps.forEach(dep => visit(dep));

      order.push(nodeId);
    };

    this.nodes.forEach((_, nodeId) => visit(nodeId));
    return order;
  }

  findConflicts() {
    const conflicts = [];
    const nameGroups = {};

    // Group by package name
    this.nodes.forEach((node, id) => {
      if (!nameGroups[node.name]) nameGroups[node.name] = [];
      nameGroups[node.name].push(id);
    });

    // Find versions of same package
    for (const [name, versions] of Object.entries(nameGroups)) {
      if (versions.length > 1) {
        conflicts.push({
          package: name,
          versions: versions.map(id => this.nodes.get(id).version),
          severity: 'warning'
        });
      }
    }

    return conflicts;
  }

  printTree(indent = 0) {
    const printed = new Set();
    const lines = [];

    const traverse = (nodeId, depth) => {
      if (printed.has(nodeId)) return;
      printed.add(nodeId);

      const node = this.nodes.get(nodeId);
      const prefix = '  '.repeat(depth) + '├─ ';
      lines.push(`${prefix}${node.name}@${node.version}`);

      const deps = this.edges.get(nodeId) || [];
      deps.forEach(dep => traverse(dep, depth + 1));
    };

    this.nodes.forEach((_, nodeId) => traverse(nodeId, 0));
    return lines.join('\n');
  }
}

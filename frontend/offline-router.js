function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function computeOfflineSafeRoute({ graph, dossier, fromLat, fromLon, toId, reports = [] }) {
  if (!graph?.nodes?.length || !graph?.edges?.length) {
    return {
      noSafeRoute: true,
      isSavedOffline: true,
      guidance: 'Not available offline. Stay where you are and call 112.',
      primaryRoute: null,
      alternateRoute: null,
      routesToAvoid: []
    };
  }

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  let startNode = graph.nodes[0];
  let bestD = Infinity;
  for (const n of graph.nodes) {
    const d = haversineMeters(fromLat, fromLon, n.lat, n.lon);
    if (d < bestD) {
      bestD = d;
      startNode = n;
    }
  }

  const goalIds = new Set(
    toId && nodeMap.has(toId)
      ? [toId]
      : (dossier?.places || [])
          .filter((p) => p.type === 'shelter' || p.type === 'hospital')
          .map((p) => p.id)
          .filter((id) => nodeMap.has(id))
  );

  const adj = new Map();
  graph.nodes.forEach((n) => adj.set(n.id, []));
  const blocked = [];

  for (const e of graph.edges) {
    const a = nodeMap.get(e.from);
    const b = nodeMap.get(e.to);
    if (!a || !b) continue;
    const midLat = (a.lat + b.lat) / 2;
    const midLon = (a.lon + b.lon) / 2;

    const hitBlocked = reports.some(
      (r) =>
        (r.category === 'blocked_road' || r.hazardType === 'blocked_road') &&
        haversineMeters(midLat, midLon, r.lat, r.lon) <= 450
    );
    if (hitBlocked) {
      blocked.push({ edgeId: e.id, name: e.name, reason: 'Blocked road reported' });
      continue;
    }

    adj.get(e.from).push({ to: e.to, edge: e, cost: e.lengthMeters });
    adj.get(e.to).push({ to: e.from, edge: e, cost: e.lengthMeters });
  }

  const dist = new Map([[startNode.id, 0]]);
  const prev = new Map();
  const visited = new Set();
  const q = [{ id: startNode.id, d: 0 }];

  while (q.length) {
    q.sort((a, b) => a.d - b.d);
    const { id: cur } = q.shift();
    if (visited.has(cur)) continue;
    visited.add(cur);

    if (goalIds.has(cur)) {
      const coords = [];
      const steps = [];
      let totalDist = 0;
      let trace = cur;
      while (prev.has(trace)) {
        const p = prev.get(trace);
        const n = nodeMap.get(trace);
        coords.unshift({ id: n.id, label: n.label, lat: n.lat, lon: n.lon });
        steps.unshift({
          stepNumber: 0,
          instruction: `Go along ${p.edge.name} toward ${n.label}`,
          distanceMeters: p.edge.lengthMeters
        });
        totalDist += p.edge.lengthMeters;
        trace = p.from;
      }
      coords.unshift({
        id: startNode.id,
        label: startNode.label,
        lat: startNode.lat,
        lon: startNode.lon
      });
      steps.forEach((s, i) => (s.stepNumber = i + 1));

      return {
        noSafeRoute: false,
        isSavedOffline: true,
        computedAt: new Date().toISOString(),
        disclaimer: 'Estimate only. Follow police and official instructions. Call 112 if unsure.',
        primaryRoute: {
          destinationId: cur,
          destinationName: nodeMap.get(cur)?.label || 'Safe Shelter',
          distanceMeters: totalDist,
          estimatedMinutes: Math.max(2, Math.round(totalDist / 250)),
          riskLevel: 'low',
          reasons: ['computed offline from saved road data'],
          coordinates: coords,
          steps
        },
        alternateRoute: null,
        routesToAvoid: blocked
      };
    }

    for (const nxt of adj.get(cur) || []) {
      const nd = dist.get(cur) + nxt.cost;
      if (nd < (dist.get(nxt.to) ?? Infinity)) {
        dist.set(nxt.to, nd);
        prev.set(nxt.to, { from: cur, edge: nxt.edge });
        q.push({ id: nxt.to, d: nd });
      }
    }
  }

  return {
    noSafeRoute: true,
    isSavedOffline: true,
    guidance: 'No safe route is currently clear. Stay where you are and call 112.',
    primaryRoute: null,
    alternateRoute: null,
    routesToAvoid: blocked
  };
}

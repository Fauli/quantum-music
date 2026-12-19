/** Alien coral: probability-weighted procedural growth, fused into one surface.
 * The branching recipe is an artistic choice, not a quantum-state reconstruction.
 */
export function measurementSeed(counts) {
  let hash = 2166136261;
  for (const [bits, count] of Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))) {
    for (const char of `${bits}:${count};`) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  }
  return hash >>> 0;
}

function randomGenerator(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function coralSkeleton(probabilities, { seed = 1, spread = 1, curl = 1, referencePeak = Math.max(...probabilities) } = {}) {
  if (!probabilities.length || probabilities.some(p => !Number.isFinite(p) || p < 0) || !Number.isFinite(referencePeak) || referencePeak <= 0) throw new RangeError('invalid coral probabilities');
  if (![spread, curl].every(Number.isFinite) || spread < 0.6 || spread > 1.5 || curl < 0.3 || curl > 1.8) throw new RangeError('invalid coral growth settings');
  const random = randomGenerator(seed), segments = [], tips = [];
  // Pool the board into sixteen regions; for the 8×8 hardware walk each region
  // contains exactly one reachable site. No extra measured detail is invented.
  const size = Math.sqrt(probabilities.length);
  if (!Number.isInteger(size) || size % 4) throw new RangeError('coral requires a square board divisible by four');
  const weights = new Array(16).fill(0);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) weights[Math.floor(y * 4 / size) * 4 + Math.floor(x * 4 / size)] += probabilities[y * size + x];
  const pooledPeak = size === 8 ? referencePeak : Math.max(...weights);
  function grow(start, yaw, pitch, length, radius, depth, handedness) {
    const points = [start], count = 12, turn = handedness * (0.45 + random() * 0.65) * curl;
    const bend = (0.85 + random() * 0.7) * curl;
    let point = start;
    for (let i = 1; i <= count; i++) {
      const t = (i - 0.5) / count, angle = yaw + turn * t * t;
      const elevation = pitch - bend * t * t * t;
      const step = length / count;
      const next = [point[0] + Math.cos(angle) * Math.cos(elevation) * step * spread,
        point[1] + Math.sin(elevation) * step, point[2] + Math.sin(angle) * Math.cos(elevation) * step * spread];
      const ra = 1 + (radius - 1) * (1 - ((i - 1) / count) ** 1.25);
      const rb = 1 + (radius - 1) * (1 - (i / count) ** 1.25);
      segments.push({ a: point, b: next, ra, rb });points.push(next);point = next;
    }
    tips.push(point);
    if (depth > 0) for (const [j, side] of [[6, -1], [9, 1]]) {
      const t = j / count;
      grow(points[j], yaw + turn * t * t + side * (0.5 + random() * 0.65),
        0.85 + random() * 0.55, length * (0.43 + random() * 0.13),
        Math.max(1.9, radius * 0.62), depth - 1, side);
    }
  }
  // A low fused root connects all sixteen branch families.
  segments.push({ a: [0, 8, 0], b: [0, 16, 0], ra: 15, rb: 11 });
  for (let i = 0; i < 16; i++) {
    const q = Math.min(1, weights[i] / pooledPeak), angle = i * Math.PI * 2 / 16 + (random() - 0.5) * 0.35;
    const ring = 7 + random() * 4;
    grow([Math.cos(angle) * ring, 7 + random() * 9, Math.sin(angle) * ring], angle,
      0.72 + q * 0.55 + random() * 0.24, 35 + q * 70, 2.8 + q * 3.3, 2, random() < 0.5 ? -1 : 1);
  }
  return { segments, tips, weights, seed: seed >>> 0 };
}

/** Smooth capsule union + marching tetrahedra. Indexed shared edges produce a
 * closed solid, including fused branch joints, instead of overlapping tubes.
 */
export function buildCoral(probabilities, options = {}) {
  const resolution = options.resolution ?? 100;
  if (!Number.isInteger(resolution) || resolution < 32 || resolution > 160) throw new RangeError('coral resolution must be 32–160');
  const skeleton = coralSkeleton(probabilities, options);
  return { ...fuseBranches(skeleton.segments, resolution), form: 'coral', seed: skeleton.seed,
    tips: skeleton.tips, weights: skeleton.weights,
    mapping: '16 probability-weighted branching families; measurement fingerprint seeds artistic angles; smooth capsule union',
    resolution, spread: options.spread ?? 1, curl: options.curl ?? 1 };
}

export function fuseBranches(segments, resolution, {blend=1.5, foot=null}={}) {
  const min = [Infinity, -4, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const { a, b, ra, rb } of segments) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], a[k] - ra - 4, b[k] - rb - 4);
    max[k] = Math.max(max[k], a[k] + ra + 4, b[k] + rb + 4);
  }
  min[1] = -4;
  if (foot) for (const k of [0,2]) {
    min[k] = Math.min(min[k], -foot.radius - 4);
    max[k] = Math.max(max[k], foot.radius + 4);
  }
  const step = Math.max(...max.map((v, k) => v - min[k])) / (resolution - 1);
  const dims = max.map((v, k) => Math.ceil((v - min[k]) / step) + 1), [nx, ny, nz] = dims;
  const size = nx * ny * nz, values = new Float32Array(size).fill(1000);
  if (foot) {
    for (let z=0;z<nz;z++) for (let x=0;x<nx;x++) {
      const radial = Math.hypot(min[0]+x*step, min[2]+z*step) - foot.radius;
      for(let y=0;y<ny;y++){
        const height=min[1]+y*step;
        if(height > foot.height + 4) break;
        values[x+nx*(y+ny*z)] = Math.max(radial + Math.max(0,height - foot.height + 2),height-foot.height);
      }
    }
  }
  for (const { a, b, ra, rb } of segments) {
    const delta = b.map((v, k) => v - a[k]), len2 = delta.reduce((sum, v) => sum + v * v, 0);
    const padding = Math.max(ra, rb) + blend + step;
    const lo = a.map((v, k) => Math.max(0, Math.floor((Math.min(v, b[k]) - padding - min[k]) / step)));
    const hi = a.map((v, k) => Math.min(dims[k] - 1, Math.ceil((Math.max(v, b[k]) + padding - min[k]) / step)));
    for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) {
      const px = min[0] + x * step - a[0], py = min[1] + y * step - a[1], pz = min[2] + z * step - a[2];
      const t = Math.max(0, Math.min(1, (px * delta[0] + py * delta[1] + pz * delta[2]) / len2));
      const d = Math.hypot(px - t * delta[0], py - t * delta[1], pz - t * delta[2]) - (ra + (rb - ra) * t);
      const index = x + nx * (y + ny * z), old = values[index];
      const h = Math.max(blend - Math.abs(d - old), 0) / blend;
      values[index] = Math.min(d, old) - h * h * blend * 0.25;
    }
  }
  if (foot) {
    // Smooth the *field* before contouring. Moving already triangulated vertices
    // near closely spaced spines can fold a patch through its neighbour.
    const prior=values.slice(), plane=nx*ny;
    for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
      const i=x+nx*(y+ny*z),d=prior[i];
      if(Math.abs(d)>2*step)continue;
      const sum=prior[i-1]+prior[i+1]+prior[i-nx]+prior[i+nx]+prior[i-plane]+prior[i+plane];
      if(sum<100)values[i]=d*.7+sum*.05;
    }
  }
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const index = x + nx * (y + ny * z);
    values[index] = Math.max(values[index], -(min[1] + y * step)) + 1e-5;
    if(foot && Math.abs(values[index])<.002*step)values[index]=(values[index]<0?-1:1)*.002*step;
  }
  const vertices = [], triangles = [], cache = new Map();
  const tetrahedra = [[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6],[0,5,1,6]];
  function position(index) { const x = index % nx, y = Math.floor(index / nx) % ny, z = Math.floor(index / (nx * ny)); return [min[0] + x * step, min[1] + y * step, min[2] + z * step]; }
  function edge(a, b) {
    if (a > b) [a, b] = [b, a];
    const key = a * size + b;
    if (cache.has(key)) return cache.get(key);
    const pa = position(a), pb = position(b), t = values[a] / (values[a] - values[b]);
    const index = vertices.length;vertices.push(pa.map((v, k) => v + (pb[k] - v) * t));cache.set(key, index);return index;
  }
  function triangle(a, b, c, direction) {
    const p = vertices[a], q = vertices[b], r = vertices[c];
    const u = q.map((v,k)=>v-p[k]), v = r.map((v,k)=>v-p[k]);
    const normal = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    triangles.push(normal.reduce((sum,v,k)=>sum+v*direction[k],0) < 0 ? [a,c,b] : [a,b,c]);
  }
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const a = x + nx * (y + ny * z), top = nx * ny;
    const cube = [a,a+1,a+1+nx,a+nx,a+top,a+top+1,a+top+1+nx,a+top+nx];
    const negative = cube.reduce((n,i)=>n+(values[i]<0),0);
    if (!negative || negative === 8) continue;
    for (const tetra of tetrahedra) {
      const inside = [], outside = [];
      for (const j of tetra) (values[cube[j]] < 0 ? inside : outside).push(cube[j]);
      if (!inside.length || !outside.length) continue;
      const ip = position(inside[0]), op = position(outside[0]), direction = op.map((v,k)=>v-ip[k]);
      if (inside.length === 1) triangle(...outside.map(o=>edge(inside[0],o)),direction);
      else if (outside.length === 1) triangle(...inside.map(i=>edge(i,outside[0])),direction);
      else {
        const [i,j]=inside,[o,p]=outside;
        const aa=edge(i,o),bb=edge(i,p),cc=edge(j,p),dd=edge(j,o);
        triangle(aa,bb,cc,direction);triangle(aa,cc,dd,direction);
      }
    }
  }
  // Discard tiny voxel islands around sub-voxel tips, retaining the connected
  // organism. Smooth its shared vertices to remove sampling facets at joints.
  const parents = vertices.map((_, i) => i);
  function root(i) { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; }
  for (const [a,b,c] of triangles) { parents[root(a)] = root(b); parents[root(c)] = root(b); }
  const counts = new Map();
  for (let i=0;i<vertices.length;i++) { const r=root(i);counts.set(r,(counts.get(r)||0)+1); }
  const largest = [...counts].sort((a,b)=>b[1]-a[1])[0][0], remap = new Map(), connectedVertices = [];
  for (let i=0;i<vertices.length;i++) if(root(i)===largest){remap.set(i,connectedVertices.length);connectedVertices.push(vertices[i]);}
  const connectedTriangles = triangles.filter(t=>remap.has(t[0])).map(t=>t.map(i=>remap.get(i)));
  if(foot){
    const bottom=connectedVertices.reduce((a,p)=>Math.min(a,p[1]),Infinity);
    for(const p of connectedVertices)p[1]-=bottom;
    return {vertices:connectedVertices,triangles:connectedTriangles,discardedIslands:counts.size-1};
  }
  const neighbors = connectedVertices.map(()=>new Set());
  for(const t of connectedTriangles)for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3];neighbors[a].add(b);neighbors[b].add(a);}
  let smooth = connectedVertices;
  for(let pass=0;pass<6;pass++)for(const factor of [.45,-.47]) {
    smooth = smooth.map((p,i)=>{
      if(p[1]<step*.15)return p;
      const average=[0,0,0];for(const n of neighbors[i])for(let k=0;k<3;k++)average[k]+=smooth[n][k];
      return p.map((v,k)=>v+factor*(average[k]/neighbors[i].size-v));
    });
  }
  return { vertices: smooth, triangles: connectedTriangles, discardedIslands: counts.size - 1 };
}

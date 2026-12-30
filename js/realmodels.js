// Real 3D cars - v18
(function () {
  var URL = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/ferrari.glb";
  var COLORS = [0xff2222, 0x2266ff, 0xffcc00, 0x22cc55, 0xffffff, 0x222222, 0xff7700, 0xff44aa, 0x8844ff, 0x00cccc];
  var scenes = [], model = null, loading = false, frame = 0, busy = false;
  var pairs = [], dracoReady = false, dracoTried = false;
  var modelSize = null, modelMinY = 0;
  var checked = new WeakSet();

  function syncPairs() {
    if (busy || !pairs.length) return;
    busy = true;
    var q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    pairs.forEach(function (p) {
      p.target.getWorldPosition(p.clone.position);
      p.clone.position.y = p.yOff;
      p.target.getWorldQuaternion(p.clone.quaternion);
      p.clone.quaternion.multiply(q);
    });
    busy = false;
  }

  function hook() {
    if (!window.THREE || !THREE.Scene) { setTimeout(hook, 300); return; }
    var oldAdd = THREE.Scene.prototype.add;
    THREE.Scene.prototype.add = function () {
      if (scenes.indexOf(this) < 0) scenes.push(this);
      return oldAdd.apply(this, arguments);
    };
    var oldUpdate = THREE.Scene.prototype.updateMatrixWorld;
    THREE.Scene.prototype.updateMatrixWorld = function () {
      syncPairs();
      return oldUpdate.apply(this, arguments);
    };
    loop();
  }

  function loadDraco() {
    if (dracoTried) return;
    dracoTried = true;
    var s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/DRACOLoader.js";
    s.onload = function () { dracoReady = true; };
    document.head.appendChild(s);
  }

  function loadCar() {
    if (loading || model || !THREE.GLTFLoader) return;
    loadDraco();
    if (!dracoReady || !THREE.DRACOLoader) return;
    loading = true;
    var draco = new THREE.DRACOLoader();
    draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/");
    var loader = new THREE.GLTFLoader();
    loader.setDRACOLoader(draco);
    loader.load(URL, function (g) {
      model = g.scene;
      model.traverse(function (o) {
        o.frustumCulled = false;
        if (o.isMesh && o.material) {
          o.castShadow = false; o.receiveShadow = false;
          o.material.metalness = 0.1; o.material.roughness = 0.5;
        }
      });
      var box = new THREE.Box3().setFromObject(model);
      modelSize = new THREE.Vector3(); box.getSize(modelSize);
      modelMinY = box.min.y;
    }, undefined, function () { loading = false; });
  }

  function biggestScene() {
    var best = null, bestN = 0;
    scenes.forEach(function (s) {
      if (s.children.length > bestN) { bestN = s.children.length; best = s; }
    });
    return best;
  }

  function isAncestor(a, b) {
    while (b) { if (b === a) return true; b = b.parent; }
    return false;
  }

  function paint(clone, color) {
    clone.traverse(function (x) {
      x.userData.real = true;
      x.frustumCulled = false;
      if (!x.isMesh || !x.material) return;
      var name = (x.material.name || "").toLowerCase();
      var c = x.material.color;
      var isBody = name.indexOf("body") >= 0 || name.indexOf("paint") >= 0 ||
        (c && c.r > 0.4 && c.r > c.g * 2 && c.r > c.b * 2);
      if (isBody) {
        x.material = x.material.clone();
        x.material.color.setHex(color);
        if (x.material.emissive) x.material.emissive.setHex(color).multiplyScalar(0.35);
      }
    });
  }

  function ghost(target) {
    target.traverse(function (x) {
      if (!x.isMesh || !x.material) return;
      x.visible = true;
      x.castShadow = false; x.receiveShadow = false;
      var mats = Array.isArray(x.material) ? x.material : [x.material];
      var cloned = mats.map(function (m) {
        var c = m.clone();
        c.transparent = true;
        c.opacity = 0;
        c.depthWrite = false;
        return c;
      });
      x.material = Array.isArray(x.material) ? cloned : cloned[0];
    });
  }

  function findCars(scene) {
    if (!model || !scene || !modelSize || pairs.length >= 30) return;
    var cands = [];
    scene.traverse(function (o) {
      if (o === scene || o.userData.real || checked.has(o)) return;
      if (!o.children || o.children.length < 2 || o.children.length > 40) return;
      checked.add(o);
      var meshes = 0;
      o.traverse(function (c) { if (c.isMesh) meshes++; });
      if (meshes < 2 || meshes > 40) return;
      var box = new THREE.Box3().setFromObject(o);
      var s = new THREE.Vector3(); box.getSize(s);
      var hi = Math.max(s.x, s.z), lo = Math.min(s.x, s.z);
      if (hi < 2.6 || hi > 6 || lo < 1.2 || lo > 2.6) return;
      if (hi / lo < 1.45) return;
      if (s.y < 0.7 || s.y > 2.1 || box.min.y < -0.6 || box.min.y > 1.2) return;
      cands.push({ o: o, meshes: meshes, hi: hi, minY: box.min.y });
    });
    cands.sort(function (a, b) { return b.meshes - a.meshes; });
    cands.forEach(function (c) {
      if (pairs.length >= 30) return;
      var dup = pairs.some(function (p) { return isAncestor(p.target, c.o) || isAncestor(c.o, p.target); });
      if (dup) return;
      var clone = model.clone(true);
      clone.userData.real = true;
      paint(clone, COLORS[pairs.length % COLORS.length]);
      var modelHi = Math.max(modelSize.x, modelSize.z);
      var sc = c.hi / modelHi;
      clone.scale.set(sc, sc, sc);
      scene.add(clone);
      ghost(c.o);
      pairs.push({ target: c.o, clone: clone, yOff: c.minY - modelMinY * sc });
    });
  }

  function loop() {
    requestAnimationFrame(loop);
    frame++;
    loadCar();
    if (frame % 300 === 0) findCars(biggestScene());
  }
  hook();
})();

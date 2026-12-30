// Real 3D cars - v13
(function () {
  var URL = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/ferrari.glb";
  var scenes = [], model = null, loading = false, frame = 0, renders = 0, busy = false;
  var pairs = [], tag = null, err = "", dracoReady = false, dracoTried = false;
  var modelSize = null, modelMinY = 0, info = "";

  function setTag(t) {
    if (!tag) {
      if (!document.body) return;
      tag = document.createElement("div");
      tag.style.cssText = "position:fixed;top:8px;left:50%;transform:translateX(-50%);background:#000a;color:#0f0;padding:4px 10px;z-index:9999;font:12px monospace;border-radius:8px;max-width:95vw";
      document.body.appendChild(tag);
    }
    tag.textContent = t;
  }

  function syncPairs() {
    if (busy || !pairs.length) return;
    busy = true;
    renders++;
    var q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    pairs.forEach(function (p) {
      p.target.getWorldPosition(p.clone.position);
      p.clone.position.y = p.yOff;
      p.target.getWorldQuaternion(p.clone.quaternion);
      p.clone.quaternion.multiply(q);
      p.clone.visible = true;
      p.target.traverse(function (x) { if (x.isMesh) x.visible = false; });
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
    s.onerror = function () { err = "draco script FAIL"; };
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
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          if (o.material) {
            o.material = o.material.clone();
            o.material.metalness = 0.1; o.material.roughness = 0.5;
            if (o.material.emissive) o.material.emissive.setHex(0x661111);
          }
        }
      });
      var box = new THREE.Box3().setFromObject(model);
      modelSize = new THREE.Vector3(); box.getSize(modelSize);
      modelMinY = box.min.y;
    }, undefined, function (e) {
      err = "FAIL: " + ((e && e.message) || e || "?");
      loading = false;
    });
  }

  function biggestScene() {
    var best = null, bestN = 0;
    scenes.forEach(function (s) {
      var n = 0;
      s.traverse(function (o) { if (o.isMesh) n++; });
      if (n > bestN) { bestN = n; best = s; }
    });
    return { scene: best, meshes: bestN };
  }

  function isAncestor(a, b) {
    while (b) { if (b === a) return true; b = b.parent; }
    return false;
  }

  function findCars(scene) {
    if (!model || !scene || !modelSize) return;
    var cands = [];
    scene.traverse(function (o) {
      if (o === scene || o.userData.real) return;
      var meshes = 0;
      o.traverse(function (c) { if (c.isMesh) meshes++; });
      if (meshes < 4 || meshes > 40) return;
      var box = new THREE.Box3().setFromObject(o);
      var s = new THREE.Vector3(); box.getSize(s);
      var hi = Math.max(s.x, s.z), lo = Math.min(s.x, s.z);
      if (hi < 3.6 || hi > 6 || lo < 1.4 || lo > 2.4) return;
      if (hi / lo < 1.7) return;
      if (s.y < 0.9 || s.y > 1.9 || box.min.y < -0.6 || box.min.y > 1.2) return;
      cands.push({ o: o, meshes: meshes, hi: hi, minY: box.min.y,
        desc: meshes + "m " + s.x.toFixed(1) + "x" + s.y.toFixed(1) + "x" + s.z.toFixed(1) });
    });
    cands.sort(function (a, b) { return b.meshes - a.meshes; });
    cands.forEach(function (c) {
      var dup = pairs.some(function (p) { return isAncestor(p.target, c.o) || isAncestor(c.o, p.target); });
      if (dup) return;
      var clone = model.clone(true);
      clone.userData.real = true;
      clone.traverse(function (x) { x.userData.real = true; x.frustumCulled = false; });
      var cube = new THREE.Mesh(
        new THREE.BoxGeometry(1, 3, 1),
        new THREE.MeshBasicMaterial({ color: 0xff0000 })
      );
      cube.position.y = 3;
      cube.userData.real = true;
      clone.add(cube);
      var modelHi = Math.max(modelSize.x, modelSize.z);
      var sc = c.hi / modelHi;
      clone.scale.set(sc, sc, sc);
      scene.add(clone);
      pairs.push({ target: c.o, clone: clone, yOff: c.minY - modelMinY * sc });
      info = c.desc;
    });
  }

  function loop() {
    requestAnimationFrame(loop);
    frame++;
    loadCar();
    var b = biggestScene();
    if (frame % 60 === 0) {
      findCars(b.scene);
      var pos = pairs.length ?
        pairs[0].clone.position.x.toFixed(0) + "," +
        pairs[0].clone.position.y.toFixed(1) + "," +
        pairs[0].clone.position.z.toFixed(0) : "-";
      var ms = modelSize ?
        modelSize.x.toFixed(1) + "x" + modelSize.y.toFixed(1) + "x" + modelSize.z.toFixed(1) : "-";
      setTag("v13 cars " + pairs.length + " " + info + " model " + ms + " pos " + pos + " r" + renders + " " + err);
    }
  }
  hook();
})();

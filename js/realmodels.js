// Real 3D cars - v6
(function () {
  var URLS = [
    "https://threejs.org/examples/models/gltf/ferrari.glb",
    "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/ferrari.glb",
    "https://raw.githubusercontent.com/mrdoob/three.js/r128/examples/models/gltf/ferrari.glb"
  ];
  var scenes = [], model = null, loading = false, frame = 0, urlIdx = 0;
  var pairs = [], tag = null, err = "";

  function setTag(t) {
    if (!tag) {
      if (!document.body) return;
      tag = document.createElement("div");
      tag.style.cssText = "position:fixed;top:8px;left:50%;transform:translateX(-50%);background:#000a;color:#0f0;padding:4px 10px;z-index:9999;font:12px monospace;border-radius:8px;max-width:95vw";
      document.body.appendChild(tag);
    }
    tag.textContent = t;
  }

  function hook() {
    if (!window.THREE || !THREE.Scene) { setTimeout(hook, 300); return; }
    var oldAdd = THREE.Scene.prototype.add;
    THREE.Scene.prototype.add = function () {
      if (scenes.indexOf(this) < 0) scenes.push(this);
      return oldAdd.apply(this, arguments);
    };
    loop();
  }

  function loadCar() {
    if (loading || model || !THREE.GLTFLoader || urlIdx >= URLS.length) return;
    loading = true;
    new THREE.GLTFLoader().load(URLS[urlIdx], function (g) {
      model = g.scene;
      model.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    }, undefined, function (e) {
      err = "FAIL" + urlIdx + ": " + ((e && e.message) || e || "?");
      urlIdx++; loading = false;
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
    if (!model || !scene) return;
    var cands = [];
    scene.traverse(function (o) {
      if (o === scene || o.userData.real) return;
      var meshes = 0;
      o.traverse(function (c) { if (c.isMesh) meshes++; });
      if (meshes < 4 || meshes > 40) return;
      var box = new THREE.Box3().setFromObject(o);
      var s = new THREE.Vector3(); box.getSize(s);
      var hi = Math.max(s.x, s.z), lo = Math.min(s.x, s.z);
      if (hi < 3 || hi > 7 || lo < 1.2 || lo > 3.2) return;
      if (s.y < 0.7 || s.y > 2.3 || box.min.y < -0.6 || box.min.y > 1.2) return;
      cands.push({ o: o, meshes: meshes });
    });
    cands.sort(function (a, b) { return b.meshes - a.meshes; });
    cands.forEach(function (c) {
      var dup = pairs.some(function (p) { return isAncestor(p.target, c.o) || isAncestor(c.o, p.target); });
      if (dup) return;
      var clone = model.clone(true);
      clone.userData.real = true;
      clone.traverse(function (x) { x.userData.real = true; });
      scene.add(clone);
      pairs.push({ target: c.o, clone: clone });
    });
  }

  function loop() {
    requestAnimationFrame(loop);
    frame++;
    loadCar();
    var b = biggestScene();
    if (frame % 60 === 0) {
      findCars(b.scene);
      setTag("RealCars r" + THREE.REVISION + ": meshes " + b.meshes +
        ", model " + (model ? "OK" : "loading") + ", cars " + pairs.length + " " + err);
    }
    var q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    pairs.forEach(function (p) {
      p.target.getWorldPosition(p.clone.position);
      p.target.getWorldQuaternion(p.clone.quaternion);
      p.clone.quaternion.multiply(q);
      p.target.visible = false;
    });
  }
  hook();
})();

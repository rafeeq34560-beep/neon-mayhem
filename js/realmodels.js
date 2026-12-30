// Real 3D car - v2
(function () {
  var URL = "https://raw.githubusercontent.com/mrdoob/three.js/r128/examples/models/gltf/ferrari.glb";
  var myScene = null, myCam = null, realCar = null, target = null, loading = false, frame = 0;

  function isPink(mat) {
    if (!mat) return false;
    if (Array.isArray(mat)) return mat.some(isPink);
    if (!mat.color) return false;
    var hsl = {};
    mat.color.getHSL(hsl);
    return hsl.h > 0.82 && hsl.h < 0.99 && hsl.s > 0.45 && hsl.l > 0.25 && hsl.l < 0.75;
  }

  function findTarget() {
    var best = null, bestDist = 999;
    myScene.children.forEach(function (child) {
      if (child === realCar) return;
      var pink = false;
      child.traverse(function (o) { if (o.isMesh && isPink(o.material)) pink = true; });
      if (!pink) return;
      var box = new THREE.Box3().setFromObject(child);
      var size = new THREE.Vector3();
      box.getSize(size);
      if (size.x < 1 || size.x > 4 || size.z < 2 || size.z > 7 || size.y > 3) return;
      var d = myCam ? child.position.distanceTo(myCam.position) : 0;
      if (d < bestDist) { bestDist = d; best = child; }
    });
    if (best && bestDist < 30) target = best;
  }

  function loadCar() {
    if (loading || realCar || !window.THREE || !THREE.GLTFLoader) return;
    loading = true;
    new THREE.GLTFLoader().load(URL, function (gltf) {
      realCar = gltf.scene;
      realCar.traverse(function (o) {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      if (myScene) myScene.add(realCar);
    });
  }

  function hook() {
    if (!window.THREE || !THREE.WebGLRenderer) { setTimeout(hook, 300); return; }
    var oldRender = THREE.WebGLRenderer.prototype.render;
    THREE.WebGLRenderer.prototype.render = function (scene, camera) {
      myScene = scene; myCam = camera;
      loadCar();
      if (realCar && realCar.parent !== scene) scene.add(realCar);
      frame++;
      if (!target && frame % 30 === 0) findTarget();
      if (realCar && target) {
        realCar.position.copy(target.position);
        realCar.rotation.y = target.rotation.y + Math.PI;
        target.visible = false;
      }
      return oldRender.call(this, scene, camera);
    };
  }
  hook();
})();

// Real 3D car loader
(function () {
  var URL = "https://raw.githubusercontent.com/mrdoob/three.js/r128/examples/models/gltf/ferrari.glb";
  function start() {
    if (!window.THREE || !THREE.GLTFLoader || !window.scene) {
      setTimeout(start, 500);
      return;
    }
    new THREE.GLTFLoader().load(URL, function (gltf) {
      var car = gltf.scene;
      car.scale.set(1, 1, 1);
      car.traverse(function (o) {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      window.realCar = car;
      scene.add(car);
      function follow() {
        requestAnimationFrame(follow);
        var p = window.player || window.playerCar || window.car;
        if (p && p.position && p !== car) {
          car.position.copy(p.position);
          car.rotation.y = p.rotation.y + Math.PI;
          p.visible = false;
        }
      }
      follow();
      console.log("Real car loaded");
    }, undefined, function (e) {
      console.log("Real car load failed", e);
    });
  }
  start();
})();

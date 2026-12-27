// Makes three.js: the parts of three.js that the viewer uses, minified and packed, in one line.
// Run it in a folder with the packages three and esbuild: node <path>/build-three.mjs
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const names='ACESFilmicToneMapping,Box3,CylinderGeometry,DirectionalLight,ExtrudeGeometry,GridHelper,Group,HemisphereLight,LatheGeometry,Mesh,MeshPhysicalMaterial,MeshStandardMaterial,PCFSoftShadowMap,PMREMGenerator,PerspectiveCamera,PlaneGeometry,Raycaster,Scene,ShadowMaterial,Shape,SphereGeometry,TorusGeometry,Vector2,Vector3,WebGLRenderer';
const {version}=JSON.parse(readFileSync('node_modules/three/package.json','utf8'));
const {outputFiles:[file]}=await build({
  stdin:{resolveDir:process.cwd(),contents:`export {${names}} from 'three';
    export {OrbitControls} from 'three/addons/controls/OrbitControls.js';
    export {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';`},
  bundle:true,minify:true,format:'iife',globalName:'THREE',write:false
});
writeFileSync(new URL('three.js',import.meta.url),
  `// three.js ${version}, MIT License, Copyright 2010-2026 three.js authors. Made by build-three.mjs: gzip, then base64.\nmodule.exports='${gzipSync(file.contents,{level:9}).toString('base64')}';\n`);

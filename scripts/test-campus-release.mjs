import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { memoryFor } from '../src/lib/campusMemory.js';
import { JOURNEY_QUESTIONS } from '../src/lib/surveyJourney.js';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

// Test the actual self-contained release, independently of the older modular fixtures.
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('map-src/web/index.html');
for (const target of ['public/map/校园地图-3D实景.html', 'dist/map/校园地图-3D实景.html']) assert.ok(read(target) === html, target + ' must match the source');
assert.ok(!/<script\b[^>]*src\s*=/i.test(html));
assert.ok(!/<link\b[^>]*href\s*=/i.test(html));
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
assert.equal(scripts.length, 3);
for (const script of scripts) {
  const result = spawnSync(process.execPath, ['--check', '--input-type=' + (/module/.test(script[1]) ? 'module' : 'commonjs')], {input:script[2], encoding:'utf8', windowsHide:true, timeout:10000});
  assert.equal(result.status, 0, result.stderr);
}
const scope = vm.createContext({console:{warn(){},log(){}},atob,btoa});
try {
  vm.runInContext(scripts[0][2], scope, {timeout:5000});
  vm.runInContext('var window={THREE};\n' + scripts[1][2].split('/* ===== campus-boot.js ===== */')[0], scope, {timeout:5000});
} catch (error) { throw new Error('实际地图内联代码载入失败：' + error.message); }
const actual = vm.runInContext('({WALK,jumpWalk,advanceWalk,shouldUse3D,data:CAMPUS_DATA_INLINE})', scope);
assert.equal(actual.data.places.length, 34);
assert.equal(actual.shouldUse3D({width:390,coarse:true}), false);
assert.equal(actual.shouldUse3D({width:1280,coarse:false}), true);
const pose={x:0,y:actual.WALK.eyeHeight+.04,z:0,yaw:0,pitch:0,settling:false};
assert.equal(actual.jumpWalk(pose),true);
assert.equal(actual.jumpWalk(pose),true);
assert.equal(actual.jumpWalk(pose),false);
const floor={canStand:()=>true,floorAt:()=>.04};
for(let i=0;i<480;i++)actual.advanceWalk(pose,floor,new Set(),1/120);
assert.equal(pose.airborne,false);assert.equal(pose.jumpsUsed,0);
assert.ok([pose.x,pose.y,pose.z].every(Number.isFinite));
assert.equal(actual.jumpWalk(pose),true);

// Exercise the exact r149 code shipped in the standalone page. The reflection
// may need a different subset, even when the main camera has not moved.
const {T, createInstanceVisibility, createVegetationGeometries} = vm.runInContext(
  '({T:THREE,createInstanceVisibility,createVegetationGeometries})', scope);
const camera = new T.PerspectiveCamera(60, 1, .1, 200);
const mirrorCamera = camera.clone();
mirrorCamera.rotation.y = Math.PI;
mirrorCamera.updateMatrixWorld();
const mirror = new T.Frustum().setFromProjectionMatrix(
  new T.Matrix4().multiplyMatrices(mirrorCamera.projectionMatrix, mirrorCamera.matrixWorldInverse));
const foliage = createVegetationGeometries(T);
const material = new T.MeshBasicMaterial();
function trees(geometry, range) {
  const mesh = new T.InstancedMesh(geometry, material, 3);
  mesh.userData.keys = ['opposite', 'near', 'far'];
  mesh.userData.detailRange = range;
  [10, -10, -100].forEach((z, i) => {
    mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(0,0,z));
    mesh.setColorAt(i, new T.Color(1,1,1));
  });
  return mesh;
}
// A high-altitude mesh must be genuinely lighter, with valid positions even
// after the indexed stem geometry has changed its index count.
for(const [near,far] of [['trunk','trunkFar'],['tree','treeFar']]){
  const faces=geom=>(geom.index?.count??geom.attributes.position.count)/3;
  assert.ok(faces(foliage[far])<faces(foliage[near])*.5);
  for(const name of [near,far]){
    const g=foliage[name];
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    if(g.index)assert.ok(g.index.array.every(n=>n<g.attributes.position.count));
  }
}
// Exercise the actual mirror. Its target should be cropped, but its projection
// and full-resolution pixels must match the old full-target path.
{
  const lakeMirror=vm.runInContext('lakeMirror',scope);
  const settings={mirrorMix:{},reflection:{},reflectionMatrix:{value:new T.Matrix4()}};
  const lake=new T.Mesh(new T.PlaneGeometry(44,50).rotateX(-Math.PI/2),new T.MeshBasicMaterial());
  lake.position.y=.55;lake.updateMatrixWorld();lake.material.userData=settings;
  let target=null,renders=0,last;
  const mock={shadowMap:{enabled:false},getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
    render:()=>{assert.equal(lake.visible,false);renders++;last=target;}};
  const mirror=lakeMirror(T,mock,{},lake);
  const cam=new T.PerspectiveCamera(45,1.62,.2,1200);
  cam.position.set(93,30,70);cam.lookAt(0,.55,0);cam.updateMatrixWorld();
  mirror.prepare(cam,true,1);mirror.render();
  assert.equal(lake.visible,true);assert.equal(target,null);
  assert.ok(last.scissorTest&&last.scissor.z*last.scissor.w<last.width*last.height*.65);
  const clip=last.scissor, projection=settings.reflectionMatrix.value.clone();
  for(const i of [0,1,2,3]){
    const uv=new T.Vector3().fromBufferAttribute(lake.geometry.attributes.position,i).applyMatrix4(lake.matrixWorld).applyMatrix4(projection);
    const x=(uv.x+1)*last.width/2,y=(uv.y+1)*last.height/2;
    assert.ok(x>=clip.x+6&&x<=clip.x+clip.z-6&&y>=clip.y+6&&y<=clip.y+clip.w-6);
  }
  mirror.prepare(cam,true,1);mirror.render();assert.equal(renders,1);
  mock.shadowMap.enabled=true;mirror.prepare(cam,true,2);mirror.render();
  assert.equal(last.scissorTest,false);assert.ok(projection.equals(settings.reflectionMatrix.value));
  assert.equal(mirror.prepare(cam,false,2),null);assert.equal(settings.mirrorMix.value,0);
  mirror.dispose();lake.geometry.dispose();lake.material.dispose();
}
console.log('航拍枝干/灌木简模、湖面倒影边界与纹理留边、静止复用、关闭倒影和实时阴影降级通过。');

// A building outside the camera frustum can still shade one inside. Bake
// from the immutable transform snapshot, not the repacked visible subset.
{
  const make=vm.runInContext('createFacadeSun',scope);
  const renderer={capabilities:{isWebGL2:true,maxTextureSize:4096},shadowMap:{enabled:false}};
  const root=new T.Group(),mat=new T.MeshLambertMaterial(),geo=new T.BoxGeometry();
  const wall=new T.InstancedMesh(geo,mat,2);wall.name='facade:brick:teach-1';
  wall.setMatrixAt(0,new T.Matrix4().makeTranslation(12,3,24));
  wall.setMatrixAt(1,new T.Matrix4().makeTranslation(-24,3,72));
  root.add(wall);
  let target=null,renders=0,instancesReleased=0,depthReleased=0;
  const original={id:'previous'};target=original;
  renderer.getRenderTarget=()=>target;
  renderer.setRenderTarget=v=>target=v;
  renderer.render=(scene,camera)=>{
    assert.ok(camera.isOrthographicCamera);
    const proxy=scene.children[0];
    assert.equal(proxy.geometry,geo);assert.equal(proxy.count,2);
    const scratch=new T.Matrix4();proxy.getMatrixAt(1,scratch);
    assert.equal(scratch.elements[14],72);
    if(!renders){
      proxy.addEventListener('dispose',()=>instancesReleased++);
      target.addEventListener('dispose',()=>depthReleased++);
    }
    renders++;
  };
  const mask={strength:{value:.75},enabled:{value:true}};
  assert.equal(make(T,renderer,{root},mask,true,'high'),null);
  assert.equal(make(T,{...renderer,capabilities:{isWebGL2:false}},{root},mask,false,'high'),null);
  const layer=make(T,renderer,{root},mask,false,'balanced');
  assert.equal(layer.size,1792);assert.equal(renders,0);
  wall.count=1;wall.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,0));
  assert.equal(layer.bake(new T.Vector3(210,234,50)),1);
  assert.equal(target,original);
  const s={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader};
  mat.onBeforeCompile(s);
  assert.ok(s.fragmentShader.includes('solarCover()'));
  assert.equal(s.uniforms.facadeEnabled,mask.enabled);
  const first=s.uniforms.facadeVP.value.clone();
  assert.equal(layer.bake(new T.Vector3(0,234,260)),2);
  assert.ok(!first.equals(s.uniforms.facadeVP.value));
  assert.equal(target,original);assert.equal(renders,2);
  layer.dispose();
  assert.equal(instancesReleased,1);assert.equal(depthReleased,1);
  geo.dispose();mat.dispose();wall.dispose();
}
console.log('建筑日照深度缓存、可见性压缩前的完整实例、太阳转向、低配分流与释放通过。');


// Sun shafts use the existing depth and sun textures, never a second copy
// of the campus. A skipped draw must also clear the previous frame's weight.
{
  const {createShaftField,LIGHTING,shadowHull}=vm.runInContext('({createShaftField,LIGHTING,shadowHull})',scope);
  const selected=Object.keys(LIGHTING);
  assert.deepEqual(selected.sort(),['daylight','dusk','golden','overcast','partly','sunbreak'].sort());
  const cfg=LIGHTING.sunbreak;
  const cam=new T.PerspectiveCamera(67,1.72,.12,1200);
  const mask={enabled:{value:true},texture:new T.Texture(),extent:{value:new T.Vector4(-270,-224,1/559,1/452)}};
  const sceneDepth=new T.DepthTexture(1920,1080);
  let calls=0,target=null,released=0;
  const r={setRenderTarget:t=>{target=t;},render:scene=>{
    assert.equal(scene.children.length,1);
    assert.equal(scene.children[0].material.uniforms.cameraDepth.value,sceneDepth);
    assert.ok(target.width<=168&&target.height<=184&&!target.depthBuffer);
    assert.equal(target.texture.format,T.RedFormat);
    calls++;
  }};
  const field=createShaftField(T,r,sceneDepth);
  const sun={...cfg,direction:new T.Vector3(0,.33,-1).normalize(),tint:new T.Vector4(1,.7,.4,1)};
  function paint(y=2,az=0,weather=sun,quality='high'){
    cam.position.set(0,y,0);cam.rotation.y=az;cam.updateMatrixWorld();
    return field.capture(cam,weather,mask,quality);
  }
  assert.equal(paint(),true);assert.equal(calls,1);assert.ok(field.light.value.w>0);
  assert.equal(paint(2,Math.PI),false);assert.equal(field.light.value.w,0);
  assert.equal(paint(36),false);assert.equal(paint(2,0,null),false);
  assert.equal(paint(2,0,{...sun,...LIGHTING.overcast}),false);
  assert.equal(paint(2,0,{...sun,...LIGHTING.dusk}),false);
  mask.enabled.value=false;assert.equal(paint(),false);mask.enabled.value=true;
  assert.equal(calls,1);assert.equal(paint(2,0,sun,'balanced'),true);
  assert.equal(target.width,124);assert.equal(field.builds,2);
  target.addEventListener('dispose',()=>released++);field.dispose();
  assert.equal(released,1);sceneDepth.dispose();mask.texture.dispose();
  const caster={x:0,z:0,y:6,w:4,h:12,d:4,rotation:0};
  const left=reach=>Math.min(...shadowHull(caster,0,reach).map(p=>p[0]));
  assert.ok(left(260/88)<left(260/234));
}
console.log('林间光束：复用场景深度、迎光/背光、室内与高空分流、阴影开关、低角度投影和释放通过。');


const crowns = trees(foliage.treeSoft, 0);
const leaves = trees(foliage.treeSoftTips, 84);
const visibility = createInstanceVisibility(T, [crowns, leaves]);
assert.equal(visibility.update(camera, null), 3);
assert.deepEqual(Array.from(crowns.userData.keys), ['near', 'far']);
assert.deepEqual(Array.from(leaves.userData.keys), ['near']);
visibility.highlight('near');
assert.equal(visibility.update(camera, mirror), 5);
assert.deepEqual(Array.from(leaves.userData.keys), ['opposite', 'near']);
assert.equal(leaves.instanceColor.getY(0), 1);
assert.ok(leaves.instanceColor.getY(1) < 1);
assert.equal(visibility.update(camera, null), 3);
assert.equal(leaves.userData.keys[0], 'near');
assert.ok(leaves.instanceColor.getY(0) < 1);
// LOD hysteresis keeps foliage steady across small camera oscillations.
function move(z) {
  camera.position.z = z;
  camera.updateMatrixWorld();
  visibility.update(camera, null);
  return Array.from(leaves.userData.keys);
}
assert.deepEqual(move(-18), ['far']);
assert.deepEqual(move(-14), ['far']);
assert.deepEqual(move(-6), ['near']);
visibility.dispose();
assert.equal(visibility.update(camera, mirror), 0);
for (const g of Object.values(foliage)) g.dispose();
material.dispose();
console.log('实际自包含3D：主视野及镜面裁剪、点选映射、远近树冠切换、临界距离防抖与释放通过。');

// The interactive scene and the static/limited-motion paths must agree.
const {leafCapacity, createLeafFall, createWalkWorld, groveCenter}=vm.runInContext(
  '({leafCapacity,createLeafFall,createWalkWorld,groveCenter})', scope);
const options={quality:'high',mode:'walk',altitude:2};
assert.equal(leafCapacity(options),72);
assert.equal(leafCapacity({...options,quality:'balanced'}),40);
for(const reason of [{weak:true},{pressure:true}])assert.equal(leafCapacity({...options,...reason}),16);
for(const reason of [{hidden:true},{reduced:true},{mode:'off'},{interior:true},{altitude:35}]){
  assert.equal(leafCapacity({...options,...reason}),0);
}
const groveX=13,groveZ=groveCenter(groveX);
const world=createWalkWorld(actual.data,{surfaces:[
  {x:groveX,z:groveZ,y:.08,h:.16,w:2.6,d:3.25,rotation:Math.atan(.115)},
  {x:groveX+7,z:groveZ,y:5.8,h:.4,w:2.6,d:3.25,rotation:0,key:'test-roof'}
]});
assert.equal(world.floorAt(groveX,groveZ),.16);
assert.equal(world.roofAt(groveX,groveZ),null);
assert.equal(world.roofAt(groveX+7,groveZ)?.top,6);
const wind=createLeafFall(T,{shadowCasters:[{kind:'tree',x:groveX,y:4,z:groveZ-7,w:3}]},world);
const light={sun:0xfff2d0,strength:1.2};
camera.position.set(groveX,2,groveZ);camera.updateMatrixWorld();
assert.equal(wind.update(camera,50,40,true,light),true);
const initial=wind.mesh.instanceMatrix.array.slice();
wind.update(camera,100,40,true,light);
assert.notDeepEqual(wind.mesh.instanceMatrix.array,initial);
for(let t=150;t<=5800;t+=50){
  wind.update(camera,t,40,false,light);
  assert.ok(wind.mesh.count<=120);
}
assert.equal(wind.live,0);
assert.ok(wind.mesh.count>0 && wind.mesh.instanceMatrix.array.every(Number.isFinite));
assert.equal(wind.update(camera,5900,0,true,light),false);
assert.equal(wind.mesh.count,0);
wind.dispose();
assert.equal(wind.layer.children.length,0);
console.log('银杏小径：地面与屋顶区分、近景落叶、限额和降级、停止后落地、场景释放通过。');
// Use one fixed position to prevent a regression to location-based palette selection.
// Look at the actual per-instance buffers for airborne, pre-scattered and landed leaves.
const {leafFamily,leafPalette,leafStyles}=vm.runInContext('({leafFamily,leafPalette,leafStyles})',scope);
const foliageSamples=[
  [0,[0xefaa43,0xffcf6b,0xe49f3e,0xd3a852,0xf7da86,0xeead53,0xbea560,0xaaa55b]],
  [1,[0x659773,0x70a36e,0x82aa73,0x63946e,0x72a67d,0x66916e]],
  [2,[0xefbbb8,0xe5a6aa,0xf2c9be]]
];
for(const [id,tints] of foliageSamples){
  for(const tint of tints){
    assert.equal(leafFamily(tint),id);
    for(const c of leafPalette(tint,leafStyles[id]))assert.equal(leafFamily(c),id);
  }
  const color=tints[0];
  const scene=createLeafFall(T,{shadowCasters:[{kind:'tree',color,x:groveX,y:4,z:groveZ-7,w:3}]},world);
  const mesh=scene.mesh,attrs=mesh.geometry.attributes;
  const colors=new Set(leafPalette(color,leafStyles[id]));
  assert.equal(scene.layer.children.length,1);
  assert.equal(attrs.species.count,72*3);
  for(const key of ['position','lance','petal']){
    assert.equal(attrs[key].count,33);
    assert.ok(attrs[key].array.every(Number.isFinite));
  }
  const checkInstances=()=>{
    const sampled=new T.Color();
    for(let i=0;i<mesh.count;i++){
      mesh.getColorAt(i,sampled);
      assert.ok(colors.has(sampled.getHex()),'instance colour follows its source crown');
      assert.equal(attrs.species.getX(i),id);
    }
  };
  assert.ok(scene.update(camera,20,40,true,light));
  const scattered=mesh.count-scene.live;
  assert.ok(scattered>0);
  checkInstances();
  for(let t=70;t<6250;t+=50)scene.update(camera,t,40,false,light);
  assert.equal(scene.live,0);
  assert.ok(mesh.count>scattered,'resting layer includes newly landed foliage');
  checkInstances();
  scene.dispose();
}
console.log('三色树冠与飘落、地面、停落实例一致，三种叶形共用一个绘制批次。');
// Exercise the same controls used by the standalone map, including a browser
// that declines pointer lock, and an embedded view without the lock API.
const {createWalkControls,cherryAxis,inCherryGrove}=vm.runInContext(
  '({createWalkControls,cherryAxis,inCherryGrove})',scope);
for(const z of [12,26.4,42,67])assert.ok(inCherryGrove(cherryAxis(z),z));
assert.equal(inCherryGrove(groveX,groveZ),false);
{
  const canvas=new EventTarget(),doc=new EventTarget(),win=new EventTarget();
  const send=(target,type,props={})=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props));
  const move=(x,y,buttons=0)=>send(canvas,'pointermove',{pointerId:4,clientX:x,clientY:y,buttons,pointerType:'mouse'});
  const esc=(repeat=false)=>send(win,'keydown',{code:'Escape',repeat});
  const calls=[];
  let exits=0,blocked=false,requests=0;
  canvas.focus=()=>{};win.self=win.top=win;
  doc.exitPointerLock=()=>{doc.pointerLockElement=null;send(doc,'pointerlockchange');};
  const controls=createWalkControls({canvas,doc,win,isActive:()=>true,canMove:()=>!blocked,
    onLook:(dx,dy)=>calls.push([dx,dy]),onExit:()=>exits++,onInput:()=>{}});
  move(120,130);
  send(canvas,'pointerdown',{button:2,pointerId:4,clientX:120,clientY:130});
  move(154,110,2);
  send(canvas,'pointerup',{pointerId:4});
  move(200,200);
  assert.deepEqual(calls,[[34,-20]]);
  canvas.requestPointerLock=()=>{requests++;throw new Error('unavailable');};
  controls.requestLock();assert.equal(controls.freeLook,true);
  move(20,24);move(33,20);
  assert.deepEqual(calls.at(-1),[13,-4]);
  esc();esc(true);assert.equal(exits,0);assert.equal(controls.freeLook,false);
  move(22,24);assert.equal(calls.length,2);
  win.top={};controls.requestLock();assert.equal(requests,1);
  move(512,128);move(480,121);assert.deepEqual(calls.at(-1),[-32,-7]);
  send(win,'blur');assert.equal(controls.freeLook,false);
  win.top=win;
  canvas.requestPointerLock=()=>{doc.pointerLockElement=canvas;send(doc,'pointerlockchange');};
  controls.requestLock();assert.equal(controls.locked,true);
  move(35,52);send(doc,'mousemove',{movementX:22,movementY:-15});
  assert.deepEqual(calls,[[34,-20],[13,-4],[-32,-7],[22,-15]]);
  esc();assert.equal(controls.locked,false);assert.equal(exits,0);
  esc();assert.equal(exits,1);
  blocked=true;controls.requestLock();assert.equal(controls.freeLook,false);
  blocked=false;canvas.requestPointerLock=()=>{};
  controls.requestLock();controls.releaseLock();
  doc.pointerLockElement=canvas;send(doc,'pointerlockchange');
  assert.equal(controls.locked,false);
  controls.dispose();esc();assert.equal(exits,1);
}
console.log('樱花林中线与银杏区分离，右键拖动、自由转向、浏览器降级、Esc 与失焦释放通过。');
// Each answer matches one real photograph and a walk in the released map.
const last=JOURNEY_QUESTIONS.at(-1);
const catalog=new Set();
for(const option of last.options){
  const view=memoryFor({[last.field]:option.text});
  assert.equal(view.choice,option.text);
  assert.match(view.key,/^[a-z0-9-]+$/);
  catalog.add(view.key);
  assert.ok(html.includes("['"+view.key+"',"),view.key+' missing from map');
  const path='art/memory/'+view.key+'.jpg';
  const src=fs.readFileSync(new URL('../public/'+path,import.meta.url));
  assert.ok(src.readUInt16BE(0)===0xffd8 && src.length>1000);
  assert.ok(src.equals(fs.readFileSync(new URL('../dist/'+path,import.meta.url))));
}
assert.equal(catalog.size,last.options.length);
assert.equal(memoryFor(null),null);
assert.equal(memoryFor({[last.field]:'unknown'}),null);
console.log('毕业选择与校园留影、三维地点和实际发布照片逐一对应。');
const {visitRoute,visitFor,storyRoute}=await import('../src/lib/campusVisits.js');
const {campusUrl}=await import('../src/lib/siteNavigation.js');
const {PLACES}=await import('../src/data/mapPlaces.js');
const {dayView}=await import('../src/lib/campusDay.js');
const {buildDaySurveyBridge,dayAnswerStatus}=await import('../src/lib/daySurveyBridge.js');
const lakeRun={version:1,variant:0,pending:false,history:['front','tinker','canteen','rehearsal','rainclub','repair','run','market','air','keep-lake']};
const sample=dayView(lakeRun),bridge=buildDaySurveyBridge(lakeRun);
const locations=visitRoute(sample.visits.map(v=>v.place),sample.keepsake);
assert.equal(locations.views[locations.start].key,'lake');
assert.equal(locations.views.length,6);
assert.equal(bridge.suggestedCount,3);
assert.match(dayAnswerStatus(bridge,{}),/7 题/);
const answered=Object.fromEntries(JOURNEY_QUESTIONS.map(q=>[q.field,q.options[0].text]));
assert.equal(memoryFor(answered).key,'lib');
assert.match(dayAnswerStatus(bridge,answered),/已经答完十题/);
assert.ok(!/待补充|还需自己/.test(dayAnswerStatus(bridge,answered)));
assert.equal(visitRoute(['club','intern','printshop']),null);
assert.equal(visitRoute(['lake','club'],'club').exact,false);
assert.equal(visitRoute(['lake','club'],'club').views[0].key,'lake');
assert.equal(visitRoute(['nightmarket','convenience']).views.length,1);
assert.equal(visitRoute(['nightmarket']).nearby,true);
assert.equal(storyRoute([{place:'操场边'},{place:'图书馆门口'}]).views[1].key,'lib');
assert.equal(visitFor('unknown'),null);
const live=campusUrl('/app/','lake','https://campus.app.workbuddy.host/app/?sharecode=valid_test&personal=private#/join/private');
assert.equal(live,'/app/map/校园地图-3D实景.html?sharecode=valid_test#visit=lake');
assert.equal(campusUrl('/','field','https://localhost/?sharecode=no'),'/'+'map/校园地图-3D实景.html#visit=field');
for(const place of PLACES){
  const dest=visitFor(place.id);if(!dest)continue;
  assert.ok(html.includes("['"+dest.key+"',"),'missing '+dest.key);
  const file='art/memory/'+dest.key+'.jpg';
  const jpg=fs.readFileSync(new URL('../public/'+file,import.meta.url));
  assert.ok(jpg.readUInt16BE(0)===0xffd8 && jpg.length>1000 && jpg.equals(fs.readFileSync(new URL('../dist/'+file,import.meta.url))));
  catalog.add(dest.key);
}
assert.equal(catalog.size,11);
console.log('地图纪念章、已答进度、游戏与问卷独立、剧场与账本路线、分享参数白名单、11个落点与留影通过。');
const edition=JSON.parse(read('dist/build-edition.json'));
assert.ok(html.includes(' '+edition.mapVersion+"'"),'map stamp must match the release edition');
const map=edition.build.artifacts.find(a=>a.path==='/map/校园地图-3D实景.html');
assert.equal(map.sha256,createHash('sha256').update(html).digest('hex'));
console.log('实际自包含3D：源码/产物一致、三段脚本语法、桌面分流、真实内联二段跳及落地重置、发布摘要通过。旧模块单测不代替本项。');

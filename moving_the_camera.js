let sound;
let miniCtx;
let lastTime = 0;
let deltaTime = 0;

async function loadOBJ(path){

    const response = await fetch(path);
    const text = await response.text();

    const tempPos = [];
    const tempUV = [];
    const tempNorm = [];

    const vertices = [];
    const indices = [];

    const lines = text.split("\n");
    let index = 0;

    for (let line of lines){
        line = line.trim();
        if(line === "" || line.startsWith("#")) continue;

        const parts = line.split(/\s+/);

        switch(parts[0]){

            case "v":
                tempPos.push([
                    parseFloat(parts[1]),
                    parseFloat(parts[2]),
                    parseFloat(parts[3])
                ]);
                break;

            case "vt":
                tempUV.push([
                    parseFloat(parts[1]),
                    parseFloat(parts[2])
                ]);
                break;

            case "vn":
                tempNorm.push([
                    parseFloat(parts[1]),
                    parseFloat(parts[2]),
                    parseFloat(parts[3])
                ]);
                break;

            case "f":
                const face = parts.slice(1);

                for(let i = 1; i < face.length - 1; i++){
                    const tri = [face[0], face[i], face[i+1]];

                    for(let vtx of tri){
                        const vals = vtx.split("/");

                        const v = tempPos[vals[0]-1];
                        const uv = vals[1] ? tempUV[vals[1]-1] : [0,0];
                        const n = vals[2] ? tempNorm[vals[2]-1] : [0,0,0];

                        vertices.push(
                            v[0], v[1], v[2],
                            n[0], n[1], n[2],
                            uv[0], uv[1]
                        );

                        indices.push(index++);
                    }
                }
                break;
        }
    }

    return {
        vertices: new Float32Array(vertices),
        indices: new Uint16Array(indices)
    };
}

class Particle {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.z = 0;

        this.vx = 0;
        this.vy = 0;
        this.vz = 0;

        this.life = 0;
        this.maxLife = 0;
        this.size = 0.1;
    }
}

class ParticleSystem {
    constructor(maxParticles) {
        this.particles = [];
        for (let i = 0; i < maxParticles; i++) {
            this.particles.push(new Particle());
        }
    }

    emit(x, y, z) {
        for (let p of this.particles) {
            if (!p.active) {
                p.active = true;

                p.x = x;
                p.y = y;
                p.z = z;

                p.vx = (Math.random() - 0.5) * 0.2;
                p.vy = Math.random() * 0.5 + 0.5;
                p.vz = (Math.random() - 0.5) * 0.2;

                p.life = 0;
                p.maxLife = 1.5 + Math.random() * 1.0;
                p.size = 0.15 + Math.random() * 0.1;

                break;
            }
        }
    }

    update(dt) {
        for (let p of this.particles) {
            if (!p.active) continue;

            p.life += dt;
            if (p.life > p.maxLife) {
                p.active = false;
                continue;
            }

            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;

            p.vy += 0.2 * dt;
        }
    }
}

class Fan {
    constructor(position) {
        this.position = position;
        this.rotation = 0;
        this.speed = 2.0;
    }

    update(deltaTime) {
        this.rotation += this.speed * deltaTime;
    }

    draw(gl, program, cubeMesh) {

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures.wall);
        gl.uniform1i(gl.getUniformLocation(program, "uTexture"), 0);
        gl.uniform1i(gl.getUniformLocation(program, "useNormalMap"), false);
   
        let hubModel = new Mat4();
        hubModel = hubModel.translate(this.position);
        hubModel = hubModel.rotate([0, 1, 0], Math.PI / 2);   
        hubModel = hubModel.scale([1.5, 1.5, 1.5]);

        gl.uniformMatrix4fv(
            gl.getUniformLocation(program, "model"),
            false,
            hubModel.m
        );
        gl.bindVertexArray(cubeMesh.vao);
        gl.drawElements(gl.TRIANGLES, cubeMesh.indexCount, gl.UNSIGNED_SHORT, 0);

        // Blades
        for (let i = 0; i < 3; i++) {
            let bladeModel = new Mat4();
            bladeModel = bladeModel.translate(this.position);
            bladeModel = bladeModel.rotate([0, 1, 0], Math.PI / 2);   
            bladeModel = bladeModel.rotate([0, 0, 1], this.rotation + i * (Math.PI * 2 / 3));
            bladeModel = bladeModel.translate([2.5, 0, 0]);
            bladeModel = bladeModel.scale([4, 0.4, 1]);

            gl.uniformMatrix4fv(
                gl.getUniformLocation(program, "model"),
                false,
                bladeModel.m
            );

            gl.bindVertexArray(cubeMesh.vao);
            gl.drawElements(gl.TRIANGLES, cubeMesh.indexCount, gl.UNSIGNED_SHORT, 0);
        }
    }

}



let gameStarted = false;
let countdown = 10;
let countdownActive = false;
let missionFailed = false;


const startButton = document.getElementById("startButton");

if(startButton){
    startButton.onclick = function () {

        gameStarted = true;

        document.getElementById("startScreen").style.display = "none";

        canvas.requestPointerLock();
    };

}
const canvas = document.getElementById("glCanvas");
function resizeCanvas(){
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

if(!canvas){
    console.error("Canvas not found!");
}

const gl = initWebGL(canvas);

const vertexShader = `#version 300 es
precision mediump float;

in vec3 aPosition;
in vec3 aNormal;
in vec2 aTexCoords;

uniform mat4 model;
uniform mat4 view;
uniform mat4 projection;

out vec3 vFragPos;
out vec3 vNormal;
out vec2 vTexCoords;

void main(){

    vec4 worldPos = model * vec4(aPosition,1.0);

    vFragPos = worldPos.xyz;
    vNormal = mat3(transpose(inverse(model))) * aNormal;
    vTexCoords = aTexCoords;

    gl_Position = projection * view * worldPos;
}
`;

const fragmentShader = `#version 300 es
precision mediump float;

in vec2 vTexCoords;
in vec3 vNormal;
in vec3 vFragPos;

out vec4 fragColour;

uniform sampler2D uNormalMap;
uniform bool useNormalMap;

uniform sampler2D uTexture;
uniform vec3 lightPositions[5];
uniform vec3 viewPos;

uniform vec3 lightColor;
uniform float reactorGlow;


uniform float panelFlash;

uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;

uniform vec3 flashlightDir;
uniform float flashlightCutoff;

void main(){

    vec3 colour = texture(uTexture, vTexCoords).rgb;

    // GREEN FLASH EFFECT
    if (panelFlash > 0.0) {
        float pulse = abs(sin(panelFlash * 20.0));
        colour = mix(colour, vec3(0.2, 1.0, 0.2), pulse);
    }

    // REACTOR RED TINT
    if (reactorGlow > 0.1) {
        colour *= vec3(1.0, 0.2, 0.2);
    }

    vec3 N = normalize(vNormal);

    vec3 T;
    if (abs(N.y) > 0.9) {
        T = vec3(1.0, 0.0, 0.0);
    } else {
        T = vec3(0.0, 1.0, 0.0);
    }

    vec3 B = normalize(cross(N, T));
    T = normalize(cross(B, N));

    mat3 TBN = mat3(T, B, N);

    vec3 norm = N;

    if (useNormalMap) {
        vec3 normalTex = texture(uNormalMap, vTexCoords).rgb;
        normalTex = normalTex * 2.0 - 1.0;
        normalTex.xy *= 3.0; 
        norm = normalize(TBN * normalTex);
    }



    vec3 viewDir = normalize(viewPos - vFragPos);

    vec3 result = vec3(0.0);

    for(int i = 0; i < 5; i++){

        vec3 lightVector = lightPositions[i] - vFragPos;
        float distance = length(lightVector);
        vec3 lightDir = normalize(lightVector);
        float intensity = 1.0;

        if (i == 4) {
            intensity = 4.0;  
        }

        float spot = 1.0;

        if (i == 4) {
            float theta = dot(lightDir, normalize(-flashlightDir));
            spot = smoothstep(flashlightCutoff, flashlightCutoff + 0.05, theta);
        }

        float diff = max(dot(norm, lightDir),0.0);

        float attenuation = 1.0 / (1.0 + 0.09 * distance + 0.032 * distance * distance);

        vec3 diffuse = diff * colour * lightColor * attenuation * intensity;

        vec3 reflectDir = reflect(-lightDir,norm);
        float spec = pow(max(dot(viewDir,reflectDir),0.0),32.0);
        vec3 specular = vec3(0.03) * spec * lightColor * attenuation * intensity;

        diffuse *= spot;
        specular *= spot;
        result += diffuse + specular;
    }

    vec3 ambient = 0.1 * colour;

    result += ambient + reactorGlow * colour * 0.8;

    // FOG
    float dist = length(vFragPos - viewPos);
    float fog = smoothstep(fogNear, fogFar, dist);
    vec3 finalColor = mix(result, fogColor, fog);

    fragColour = vec4(finalColor, 1.0);
}
`;

const skyboxVertexShader = `#version 300 es
precision mediump float;

in vec3 aPosition;

uniform mat4 view;
uniform mat4 projection;

out vec3 vTexCoords;

void main() {
    vTexCoords = aPosition;
    vec4 pos = projection * mat4(mat3(view)) * vec4(aPosition, 1.0);
    gl_Position = pos.xyww;
}
`;

const skyboxFragmentShader = `#version 300 es
precision mediump float;

in vec3 vTexCoords;
out vec4 fragColour;

uniform samplerCube skybox;

void main() {
    fragColour = texture(skybox, vTexCoords);
}
`;

const particleVertexShader = `#version 300 es
precision mediump float;

in vec3 aPosition;

uniform mat4 model;
uniform mat4 view;
uniform mat4 projection;

void main() {
    gl_Position = projection * view * model * vec4(aPosition, 1.0);
}
`;

const particleFragmentShader = `#version 300 es
precision mediump float;

out vec4 fragColour;

uniform vec3 particleColor;

void main() {
    fragColour = vec4(particleColor, 1.0);
}
`;
const program = createProgram(gl, vertexShader, fragmentShader);
const programSkybox = createProgram(gl, skyboxVertexShader, skyboxFragmentShader);
const programParticles = createProgram(gl, particleVertexShader, particleFragmentShader);

gl.useProgram(program);

const uLightColor   = gl.getUniformLocation(program, "lightColor");
const uReactorGlow  = gl.getUniformLocation(program, "reactorGlow");
const uNormalMap    = gl.getUniformLocation(program, "uNormalMap");
const uUseNormalMap = gl.getUniformLocation(program, "useNormalMap");
const uFogColor     = gl.getUniformLocation(program, "fogColor");
const uFogNear      = gl.getUniformLocation(program, "fogNear");
const uFogFar       = gl.getUniformLocation(program, "fogFar");
const uPanelFlash   = gl.getUniformLocation(program, "panelFlash");

gl.uniform3f(uLightColor, 0.3, 0.3, 0.3);
gl.uniform1f(uReactorGlow, 0.0);

gl.uniform3f(uFogColor, 0.05, 0.05, 0.05);
gl.uniform1f(uFogNear, 10.0);
gl.uniform1f(uFogFar, 40.0);

gl.activeTexture(gl.TEXTURE1);
gl.uniform1i(uNormalMap, 1);

gl.uniform3f(uLightColor, 0.25, 0.25, 0.25); 
gl.uniform1f(uReactorGlow, 0.0);      

// fog settings
gl.uniform3f(gl.getUniformLocation(program, "fogColor"), 0.3, 0.1, 0.0); 
gl.uniform1f(gl.getUniformLocation(program, "fogNear"), 10.0);
gl.uniform1f(gl.getUniformLocation(program, "fogFar"), 40.0);

// MESHES
const cubeMesh = createCubeMesh(gl, program);
const planeMesh = createPlaneMesh(gl, program);
const cylinderMesh = createCylinderMesh(gl, program);
const skyboxMesh = createSkyboxVao(gl, programSkybox);
const particleMesh = createParticleVao(gl, programParticles);
let reactorMesh;
console.log("cubeMesh =", cubeMesh);
console.log("planeMesh =", planeMesh);
console.log("cylinderMesh =", cylinderMesh);

// TEXTURES
const textures = {
    floor: loadTexture(gl,"textures/metal_floor.png"),
    wall: loadTexture(gl,"textures/metal_wall.png"),
    ceiling: loadTexture(gl,"textures/ceiling_panel.png"),
    light: loadTexture(gl,"textures/light_panels.png"),
    reactor: loadTexture(gl,"textures/reactor_core.png"),
    panel_on: loadTexture(gl,"textures/panel_on.jpg"),
    door: loadTexture(gl,"textures/metal_door.png"),
    pillar: loadTexture(gl,"textures/pillars.png"),

    floorNormal: loadTexture(gl,"textures/metal_floor_normal.png"),
    wallNormal:  loadTexture(gl,"textures/metal_wall_normal.png"),
};

function loadCubemap(gl, paths) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);

    const targets = [
        gl.TEXTURE_CUBE_MAP_POSITIVE_X,
        gl.TEXTURE_CUBE_MAP_NEGATIVE_X,
        gl.TEXTURE_CUBE_MAP_POSITIVE_Y,
        gl.TEXTURE_CUBE_MAP_NEGATIVE_Y,
        gl.TEXTURE_CUBE_MAP_POSITIVE_Z,
        gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
    ];

    let loaded = 0;

    paths.forEach((src, i) => {
        const img = new Image();
        img.onload = () => {
            gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
            gl.texImage2D(targets[i], 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

            loaded++;

            if (loaded === 6) {
                gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
                gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            }
        };
        img.src = src;
    });

    return texture;
}


const skyboxTexture = loadCubemap(gl, [
    "skybox/right.png",
    "skybox/left.png",
    "skybox/top.png",
    "skybox/bottom.png",
    "skybox/front.png",
    "skybox/back.png"
]);

const reactorParticles = new ParticleSystem(200);

// OBJECTS
let reactorOn = false;
let missionComplete = false;
const objects = [

    { mesh:"plane", position:[0,-2,-15], scale:[40,1,40], texture:"floor" },

    // LEFT WALL
    { mesh:"cube", position:[-14,3,-35], scale:[11,10,1], texture:"wall" },
    // RIGHT WALL
    { mesh:"cube", position:[14,3,-35], scale:[11,10,1], texture:"wall" },
    // DOOR
    { mesh:"cube", position:[0,3,-35], scale:[17,10,0.5], texture:"door", door:true},

    { mesh:"cube", position:[0,3,5], scale:[40,10,1], texture:"wall" },
    { mesh:"cube", position:[-20,3,-15], scale:[1,10,40], texture:"wall" },
    { mesh:"cube", position:[20,3,-15], scale:[1,10,40], texture:"wall" },

    { mesh:"plane", position:[0,7.2,-15], scale:[40,1,40], texture:"ceiling" },

    { mesh:"cube", position:[-10,7.2,-5], scale:[1,0.2,1], texture:"light" },
    { mesh:"cube", position:[10,7.2,-5], scale:[1,0.2,1], texture:"light" },
    { mesh:"cube", position:[-10,7.2,-25], scale:[1,0.2,1], texture:"light" },
    { mesh:"cube", position:[10,7.2,-25], scale:[1,0.2,1], texture:"light" },

    { mesh:"reactor", position:[0,0.5,-15], scale:[1, 1, 1], texture:"reactor", collidable:true },

    { mesh:"cube", position:[-8,0.5,-18], scale:[2,5,0.5], texture:"panel_on" , collidable:true, interactive: true, activated: false, flashTime:0},
    { mesh:"cube", position:[6,0.5,-12], scale:[2,5,0.5], texture:"panel_on", collidable:true ,interactive: true,activated: false, flashTime:0},

    { mesh:"cube", position:[0,2.5,-5], scale:[1,9.5,1], texture:"pillar", collidable:true },
    { mesh:"cube", position:[12, 2.5,-15], scale:[1,9.5,1], texture:"pillar", collidable:true },
    { mesh:"cube", position:[-12,2.5,-15], scale:[1,9.5,1], texture:"pillar", collidable:true },
    { mesh:"cube", position:[0,2.5,-25], scale:[1,9.5,1], texture:"pillar", collidable:true }

];

// LIGHT POSITIONS
const lightPositions = new Float32Array([
    -10,3,-5,
    10,3,-5,
    -10,3,-25,
    10,3,-25,
    0, 0, 0
]);

// CAMERA
const camera = new Camera();
const input = new Input(canvas);

// RENDER LOOP
let lastFrameTime = performance.now();

function render(time) {

    deltaTime = (time - lastTime) / 1000;  
    lastTime = time;

   
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(programSkybox);

    const viewNoTranslation = new Mat4().copy(camera.getViewMatrix());
    viewNoTranslation.m[12] = 0;
    viewNoTranslation.m[13] = 0;
    viewNoTranslation.m[14] = 0;

    gl.uniformMatrix4fv(
        gl.getUniformLocation(programSkybox, "view"),
        false,
        viewNoTranslation.m
    );

    gl.uniformMatrix4fv(
        gl.getUniformLocation(programSkybox, "projection"),
        false,
        camera.getPerspectiveMatrix().m
    );

    gl.bindVertexArray(skyboxMesh.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, skyboxTexture);
    gl.uniform1i(gl.getUniformLocation(programSkybox, "skybox"), 0);

    gl.drawElements(gl.TRIANGLES, skyboxMesh.indexCount, gl.UNSIGNED_SHORT, 0);

    gl.depthFunc(gl.LESS);

    gl.useProgram(program);

    // FLASHLIGHT POSITION
    lightPositions[12] = camera.eye[0];
    lightPositions[13] = camera.eye[1];
    lightPositions[14] = camera.eye[2];

    // FLASHLIGHT DIRECTION
    const forward = camera.rotation.rotateVector([0, 0, -1]);

    const flashlightDirLoc = gl.getUniformLocation(program, "flashlightDir");
    if (flashlightDirLoc !== null) {
        gl.uniform3fv(flashlightDirLoc, new Float32Array(forward));
    } else {
        console.warn("flashlightDir uniform not found");
    }

    // FLASHLIGHT CUTOFF
    const cutoffLoc = gl.getUniformLocation(program, "flashlightCutoff");
    if (cutoffLoc !== null) {
        gl.uniform1f(cutoffLoc, 0.9);
    } else {
        console.warn("flashlightCutoff uniform not found");
    }

    gl.uniform3fv(
        gl.getUniformLocation(program, "lightPositions"),
        lightPositions
    );


    if(!gameStarted){
        requestAnimationFrame(render);
        return;
    }
    // ROOM BOUNDARIES
    const minX = -19.5;
    const maxX =  19.5;
    const minZ = -34.5;
    const maxZ =   4.5;
    const minY = -1.5;
    const maxY =  6.7;

    let prevX = camera.eye[0];
    let prevY = camera.eye[1];
    let prevZ = camera.eye[2];
    
    camera.update(input, deltaTime);
    reactorParticles.update(deltaTime);


    if (camera.eye[0] < minX || camera.eye[0] > maxX) {
        camera.eye[0] = prevX;
    }


    if (camera.eye[2] < minZ || camera.eye[2] > maxZ) {
        camera.eye[2] = prevZ;
    }


    if (camera.eye[1] < minY || camera.eye[1] > maxY) {
        camera.eye[1] = prevY;
    }
    

        gl.useProgram(programParticles);

        gl.uniformMatrix4fv(
            gl.getUniformLocation(programParticles, "view"),
            false,
            camera.getViewMatrix().m
        );

        gl.uniformMatrix4fv(
            gl.getUniformLocation(programParticles, "projection"),
            false,
            camera.getPerspectiveMatrix().m
        );

        gl.bindVertexArray(particleMesh.vao);

        for (let p of reactorParticles.particles) {
            if (!p.active) continue;

            const model = new Mat4();
            model.translate([p.x, p.y, p.z]);
            model.scale([p.size, p.size, p.size]);

            gl.uniformMatrix4fv(
                gl.getUniformLocation(programParticles, "model"),
                false,
                model.m
            );

            gl.uniform3f(
                gl.getUniformLocation(programParticles, "particleColor"),
                1.0, 0.9, 0.2
            );

            gl.drawElements(gl.TRIANGLES, particleMesh.indexCount, gl.UNSIGNED_SHORT, 0);
        }

        gl.useProgram(program);

        gl.uniformMatrix4fv(
            gl.getUniformLocation(program,"view"),
            false,
            camera.getViewMatrix().m
        );

        gl.uniformMatrix4fv(
            gl.getUniformLocation(program,"projection"),
            false,
            camera.getPerspectiveMatrix().m
        );

        fan.update(deltaTime);
        fan.draw(gl, program, cubeMesh);




    
    if(reactorOn){
        const t = performance.now() * 0.005;
        const pulse = 0.5 + Math.sin(t) * 0.5;
        gl.uniform1f(uReactorGlow, pulse);
    }

    if (reactorOn) {
        const doorTop = objects.find(o => o.door).position[1];

        if (doorTop >= 12) { 
            if (camera.eye[0] > -8.5 && camera.eye[0] < 8.5) {
            }
        }
    }

    // COLLISION
    for (let obj of objects){

      if(obj.collidable){

        let px = obj.position[0];
        let pz = obj.position[2];

        let sx = obj.scale[0] / 2;
        let sz = obj.scale[2] / 2;

        if(
          camera.eye[0] > px - sx &&
          camera.eye[0] < px + sx &&
          camera.eye[2] > pz - sz &&
          camera.eye[2] < pz + sz
        ){
          camera.eye[0] = prevX;
          camera.eye[2] = prevZ;
        }
      }
    }

    let nearPanel = false;

    for (let obj of objects) {
        if (obj.interactive && !obj.activated) {

            let dx = camera.eye[0] - obj.position[0];
            let dz = camera.eye[2] - obj.position[2];
            let dist = Math.sqrt(dx*dx + dz*dz);

            if (dist < 3) {
                nearPanel = true;
                break;
            }
        }
    }

    if (nearPanel) {
        document.getElementById("interactHint").style.display = "block";
    } else {
        document.getElementById("interactHint").style.display = "none";
    }


    // PANEL INTERACTION BY USING THE E BUTTON
    if(input.isDown("e")){
        for(let obj of objects){
            if(obj.interactive){

                let dx = camera.eye[0] - obj.position[0];
                let dz = camera.eye[2] - obj.position[2];
                let dist = Math.sqrt(dx*dx + dz*dz);

                if(dist < 3 && !obj.activated){

                    obj.activated = true;
                    obj.flashTime = 1.0;
                    sound.play("panelBeep");

                    document.getElementById("message").innerText = "CONTROL UNIT ACTIVATED";
                    setTimeout(() => {
                        document.getElementById("message").innerText = "";
                    }, 1500);
                }
            }
        }
    }

    let activePanels = objects.filter(o => o.interactive && o.activated).length;
    document.getElementById("objective").innerText = `OBJECTIVE: Activate both control units (${activePanels}/2)`;


    if (activePanels >= 2 && reactorOn === false) {
        reactorOn = true;
        sound.play("reactorStart");
        countdown = 10;
        countdownActive = true;
        document.getElementById("countdown").style.display = "block";

        // Start reactor
        setInterval(() => {
            reactorParticles.emit(0, 3.5, -15);
        }, 50);

        // turn room lights red
        gl.uniform3f(uLightColor, 1.0, 0.0, 0.0);

        // turn reactor glow on
        gl.uniform1f(uReactorGlow, 1.0);

        for (let obj of objects) {
            if (obj.mesh === "reactor") {
            }
        }
        document.getElementById("message").innerText = "REACTOR ONLINE";

        setTimeout(() => {
            document.getElementById("message").innerText = "";
        }, 2000);
    }


    // DOOR OPEN
    if(reactorOn){

        for(let obj of objects){

            if(obj.door){

                if(obj.position[1] < 12){
                    obj.position[1] += 0.05;
                } else {
                    obj.collidable = false;
                }

            }
        }
        const shake = Math.sin(performance.now() * 0.02) * 0.05;
        camera.eye[0] += shake;
    }

    gl.uniformMatrix4fv(
        gl.getUniformLocation(program,"view"),
        false,
        camera.getViewMatrix().m
    );

    gl.uniformMatrix4fv(
        gl.getUniformLocation(program,"projection"),
        false,
        camera.getPerspectiveMatrix().m
    );

    gl.uniform3f(
        gl.getUniformLocation(program,"viewPos"),
        camera.eye[0],
        camera.eye[1],
        camera.eye[2]
    );

    for(let obj of objects){

        let mesh = cubeMesh;

        if(obj.mesh === "plane") mesh = planeMesh;
        else if(obj.mesh === "cylinder") mesh = cylinderMesh;
        else if(obj.mesh === "reactor"){
            if(!reactorMesh) continue;
            mesh = reactorMesh;
        }

        gl.bindVertexArray(mesh.vao);
        // COLOUR TEXTURE 
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures[obj.texture]);
        gl.uniform1i(gl.getUniformLocation(program, "uTexture"), 0);

        // NORMAL MAP
        gl.activeTexture(gl.TEXTURE1);

        if (obj.texture === "floor") {
            gl.bindTexture(gl.TEXTURE_2D, textures.floorNormal);
            gl.uniform1i(uUseNormalMap, true);
        }
        else if (obj.texture === "wall" || obj.texture === "pillar") {
            gl.bindTexture(gl.TEXTURE_2D, textures.wallNormal);
            gl.uniform1i(uUseNormalMap, true);
        }
        else {
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.uniform1i(uUseNormalMap, false);
        }

        gl.uniform1i(uNormalMap, 1);


        const model = new Mat4();
        model.translate(obj.position);
        model.scale(obj.scale);

        gl.uniformMatrix4fv(
            gl.getUniformLocation(program,"model"),
            false,
            model.m
        );

        let flash = 0;

        if (obj.interactive && obj.flashTime > 0) {
            flash = obj.flashTime;
            obj.flashTime -= 0.05;   // countdown
        }

        gl.uniform1f(uPanelFlash, flash);

        gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    // WIN CONDITION
    if(reactorOn){

        if(camera.eye[2] < -34 && !missionComplete){
            missionComplete = true;
            countdownActive = false;
            document.getElementById("countdown").style.display = "none";
            document.exitPointerLock();  

            document.getElementById("message").innerText = "Mission Accomplished";

            setTimeout(() => {
                document.getElementById("fade").style.opacity = 1;
            }, 1500);

            setTimeout(() => {
                const msg = document.getElementById("message");
                msg.innerText = "THANK YOU FOR PLAYING";
                msg.style.opacity = 1;
            }, 3500);
        }

    }

    if(reactorOn){

        let dx = camera.eye[0] - 0;
        let dz = camera.eye[2] + 40;

        let dist = Math.sqrt(dx*dx + dz*dz);

        if(dist < 5){
            document.getElementById("message").innerText = "Mission Accomplished";
        }

    }

    if (countdownActive && !missionComplete && !missionFailed) {

        countdown -= deltaTime; 

        if (countdown < 0) countdown = 0;

        document.getElementById("countdown").innerText =
            "Reactor Overload in: " + countdown.toFixed(1);

        if (countdown <= 0) {
            missionFailed = true;
            countdownActive = false;
            document.exitPointerLock();
            triggerFailure();
        }
    }

    requestAnimationFrame(render);
}

main();

function triggerFailure() {

    document.getElementById("message").innerText = "MISSION FAILED";
    document.exitPointerLock(); 

    // red flash
    document.getElementById("fade").style.background = "red";
    document.getElementById("fade").style.opacity = 0.3;

    // camera shake for 2 seconds
    let shakeEnd = performance.now() + 2000;

    function shakeLoop() {
        if (performance.now() < shakeEnd) {
            camera.eye[0] += (Math.random() - 0.5) * 0.3;
            camera.eye[1] += (Math.random() - 0.5) * 0.3;
            requestAnimationFrame(shakeLoop);
        } else {
            document.getElementById("fade").style.transition = "opacity 2s";
            document.getElementById("fade").style.opacity = 1;

            setTimeout(() => {
                document.getElementById("message").innerText = "SYSTEM FAILURE";
            }, 2000);
        }
    }

    shakeLoop();
}


async function main(){

    const model = await loadOBJ("textures/reactor.obj");
    console.log(model);
    reactorMesh = createVao(gl, program, model.vertices, model.indices);

    sound = new SoundManager();

    sound.load("panelBeep", "sounds/panel_beep.wav", false, 0.6);
    sound.load("reactorStart", "sounds/reactor_start.wav", false, 1.0);

    window.fan = new Fan([19, 3, -15]);  

    render();
}

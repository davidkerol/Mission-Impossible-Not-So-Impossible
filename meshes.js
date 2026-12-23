function createCubeMesh(gl, program){

  const vertices = new Float32Array([
    -0.5,-0.5,-0.5, 0,0,-1, 0,0,
    0.5,-0.5,-0.5, 0,0,-1, 1,0,
    0.5,0.5,-0.5, 0,0,-1, 1,1,
    -0.5,0.5,-0.5, 0,0,-1, 0,1,

    -0.5,-0.5,0.5, 0,0,1, 0,0,
    0.5,-0.5,0.5, 0,0,1, 1,0,
    0.5,0.5,0.5, 0,0,1, 1,1,
    -0.5,0.5,0.5, 0,0,1, 0,1,

  ]);

  const indices = new Uint16Array([

    0,1,2, 2,3,0,
    4,5,6, 6,7,4,

    0,4,7, 7,3,0,
    1,5,6, 6,2,1,

    3,2,6, 6,7,3,
    0,1,5, 5,4,0

  ]);

  return createVao(gl, program, vertices, indices);

}

function createPlaneMesh(gl, program){

  const vertices = new Float32Array([

    -0.5,0,-0.5, 0,1,0, 0,0,
    0.5,0,-0.5, 0,1,0, 1,0,
    0.5,0,0.5, 0,1,0, 1,1,
    -0.5,0,0.5, 0,1,0, 0,1

  ]);

  const indices = new Uint16Array([
    0,1,2,
    2,3,0
  ]);

  return createVao(gl, program, vertices, indices);

}

function createCylinderMesh(gl, program){

  const segments = 24;

  let vertices = [];
  let indices = [];

  for(let i=0;i<=segments;i++){

    let angle = i/segments * Math.PI*2;

    let x = Math.cos(angle)*0.5;
    let z = Math.sin(angle)*0.5;

    vertices.push(x,-0.5,z, x,0,z, i/segments,0);
    vertices.push(x,0.5,z, x,0,z, i/segments,1);

  }

  for(let i=0;i<segments;i++){

    let start = i*2;

    indices.push(start,start+1,start+2);
    indices.push(start+1,start+3,start+2);

  }

  return createVao(gl, program, new Float32Array(vertices), new Uint16Array(indices));

}
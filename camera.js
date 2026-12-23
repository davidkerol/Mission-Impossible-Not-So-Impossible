class Camera {

  constructor() {

    this.maxSpeed = 8;
    this.turnSpeed = 0.002;

    this.yaw = 0;
    this.pitch = 0;
    this.rotation = new Quaternion();


    this.eye = [0,2,-10];

    this.worldUp = [0,1,0];

    this.fov = 45 * Math.PI / 180;
    this.aspect = 1280 / 720;
    this.near = 0.1;
    this.far = 1000;

  }

  update(input, dt) {

    const xAxis = [1, 0, 0];
    const yAxis = [0, 1, 0];
    const zAxis = [0, 0, -1];

    // Mouse input
    const mouse = input.consumeMouseDelta();
    this.yaw -= mouse.x * this.turnSpeed;
    this.pitch -= mouse.y * this.turnSpeed;

    // Rotation quaternions
    const qPitch = Quaternion.fromAxisAngle(xAxis, this.pitch);
    const qYaw = Quaternion.fromAxisAngle(yAxis, this.yaw);

    this.rotation = qYaw.multiply(qPitch).normalize();

    // Camera vectors
    const front = this.rotation.rotateVector(zAxis);
    const right = this.rotation.rotateVector(xAxis);


    // Movement
    let moveDir = [0, 0, 0];

    if (input.isDown("w")) moveDir = addVector(moveDir, front);
    if (input.isDown("s")) moveDir = subtractVector(moveDir, front);
    if (input.isDown("a")) moveDir = subtractVector(moveDir, right);
    if (input.isDown("d")) moveDir = addVector(moveDir, right);

    if (length(moveDir) > 0) moveDir = normalize(moveDir);

    this.eye = addVector(this.eye, scaleVector(moveDir, this.maxSpeed * dt));
  }


  getViewMatrix() {
    const rotateMatrix = this.rotation.inverse().matrix();
    const translateMatrix = new Mat4().translate([
        -this.eye[0],
        -this.eye[1],
        -this.eye[2]
    ]);
    return rotateMatrix.multiply(translateMatrix);
  }

  getPerspectiveMatrix(){

    const t = this.near * Math.tan(this.fov/2);
    const r = this.aspect * t;
    const fn = 1/(this.far-this.near);

    return new Mat4().set([
      this.near/r,0,0,0,
      0,this.near/t,0,0,
      0,0,-(this.far+this.near)*fn,-1,
      0,0,-2*this.far*this.near*fn,0
    ]);

  }

  getForwardVector() {
    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    const cosYaw = Math.cos(this.yaw);
    const sinYaw = Math.sin(this.yaw);

    return [
        cosPitch * sinYaw,
        sinPitch,
        cosPitch * cosYaw
    ];
  }
}
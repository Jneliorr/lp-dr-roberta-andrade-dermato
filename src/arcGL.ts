import type { Texture } from 'ogl'

export type Placement = {
  x: number, y: number, angle: number, visible: boolean, image: HTMLImageElement
}

const vertex = `#version 300 es
  in vec3 position;
  in vec2 uv;
  uniform mat4 projectionMatrix, modelViewMatrix;
  uniform float speed, phase;
  out vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += (sin(p.x * 4.0 + phase) + cos(p.y * 2.0 + phase)) * speed;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`

const fragment = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D photo;
  uniform vec2 size;
  uniform float ratio;
  out vec4 color;
  void main() {
    float aspect = size.x / size.y;
    vec2 crop = min(vec2(1.), vec2(aspect / ratio, ratio / aspect));
    vec4 texel = texture(photo, (vUv - .5) * crop + .5);
    float radius = 16.;
    vec2 d = abs(vUv - .5) * size - size * .5 + radius;
    float sdf = length(max(d, 0.)) + min(max(d.x,d.y),0.) - radius;
    color = vec4(texel.rgb, texel.a * (1. - smoothstep(-1., .2, sdf)));
  }`

export function createLayer(ogl: typeof import('ogl'), canvas: HTMLCanvasElement, count: number) {
  const renderer = new ogl.Renderer({
    canvas, webgl: 2, dpr: Math.min(devicePixelRatio, 2), alpha: true, depth: false, antialias: true
  })
  const { gl } = renderer
  const scene = new ogl.Transform()
  const camera = new ogl.Camera(gl, { near: 1, far: 3000 })
  camera.position.z = 1100
  const geometry = new ogl.Plane(gl, { widthSegments: 36, heightSegments: 24 })
  const textures = new Map<string, Texture>()
  const planes = Array.from({ length: count }, () => {
    const program = new ogl.Program(gl, {
      vertex, fragment, transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        photo: { value: null }, size: { value: [1,1] }, ratio: { value: 1 },
        speed: { value: 0 }, phase: { value: 0 }
      }
    })
    if (!gl.getProgramParameter(program.program, gl.LINK_STATUS)) throw Error('WebGL unavailable')
    const mesh = new ogl.Mesh(gl, { geometry, program, frustumCulled: false })
    mesh.setParent(scene)
    return mesh
  })

  return {
    resize(width: number, height: number) {
      renderer.setSize(width, height)
      // At z = 0 one camera unit corresponds to one CSS pixel.
      camera.perspective({ fov: Math.atan(height / 2200) * 360 / Math.PI, aspect: width / height })
    },
    draw(positions: Placement[], width: number, height: number, speed: number) {
      if (gl.isContextLost()) throw Error('WebGL context lost')
      const phase = performance.now() / 350
      planes.forEach((mesh, index) => {
        const { image, visible, x, y, angle } = positions[index]
        mesh.visible = visible && image.complete && image.naturalWidth > 0
        if (!mesh.visible) return
        if (!textures.has(image.src)) {
          textures.set(image.src, new ogl.Texture(gl, { image }))
        }
        mesh.position.set(x, -y, 0)
        mesh.rotation.z = -angle
        mesh.scale.set(width, height, 24)
        const u = mesh.program.uniforms
        u.photo.value = textures.get(image.src)
        u.size.value = [width, height]
        u.ratio.value = image.naturalWidth / image.naturalHeight
        u.phase.value = phase
        u.speed.value = Math.min(1, Math.abs(speed) * 4)
      })
      renderer.render({ scene, camera })
      if (gl.getError() !== gl.NO_ERROR) throw Error('Texture upload failed')
      positions.forEach(({ image }, index) => {
        image.style.opacity = planes[index].visible ? '0' : '1'
      })
    },
    dispose() {
      planes.forEach(mesh => mesh.program.remove())
      geometry.remove()
      textures.forEach(texture => gl.deleteTexture(texture.texture))
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}

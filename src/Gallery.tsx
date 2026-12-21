import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { setupArc, wrap } from './arc'

type Photo = { file: string, title: string, category: string }
const photos: Photo[] = [
  { file: 'recepcao', title: 'Recepção em São Gonçalo', category: 'São Gonçalo' },
  { file: 'consulta', title: 'Dra. Roberta no consultório', category: 'Dra. Roberta' },
  { file: 'icarai', title: 'Recepção em Icaraí', category: 'Niterói' },
  { file: 'sala', title: 'Sala de procedimentos', category: 'São Gonçalo' },
  { file: 'dermatologista', title: 'Dra. Roberta Andrade', category: 'Dra. Roberta' },
  { file: 'mesa', title: 'Consultório no Centro de São Gonçalo', category: 'São Gonçalo' },
  { file: 'roberta', title: 'Retrato da dermatologista', category: 'Dra. Roberta' }
]
const categories = ['Todos', ...new Set(photos.map(p => p.category))]

type ViewerProps = {
  items: Photo[], initial: number, onClose: () => void
}

function PhotoViewer({items, initial, onClose}: ViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number, y: number } | null>(null)
  const [index, select] = useState(initial)
  const [zoom, setZoom] = useState(false)
  const photo = items[index]
  function change(delta: number) {
    select(previous => wrap(previous + delta, items.length))
    setZoom(false)
  }
  useLayoutEffect(() => { dialog.current!.showModal() }, [])
  useLayoutEffect(() => {
    const el = viewport.current!
    el.scrollLeft = zoom ? (el.scrollWidth - el.clientWidth) / 2 : 0
    el.scrollTop = zoom ? (el.scrollHeight - el.clientHeight) / 2 : 0
  }, [index, zoom])
  return <dialog ref={dialog} className="viewer" aria-labelledby="photo-caption" onClose={onClose}
    onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}
    onKeyDown={e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        change(e.key === 'ArrowRight' ? 1 : -1)
      }
    }}>
    <figure>
      <div className="viewer-actions">
        <button className="circle" aria-label={zoom ? 'Reduzir para 1x' : 'Ampliar para 2x'}
          onClick={() => setZoom(!zoom)}>{zoom ? <ZoomOut /> : <ZoomIn />}</button>
        <button className="circle" aria-label="Fechar foto" onClick={() => dialog.current?.close()}><X /></button>
      </div>
      <div className="photo-scroll" ref={viewport} data-zoom={zoom}
        onTouchStart={e => {
          const finger = e.touches[0]
          touch.current = !zoom && e.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null
        }}
        onTouchCancel={() => { touch.current = null }}
        onTouchEnd={e => {
          if (!touch.current || zoom) return
          const finger = e.changedTouches[0]
          const dx = finger.clientX - touch.current.x
          const dy = finger.clientY - touch.current.y
          if (Math.abs(dx) > Math.max(40, Math.abs(dy))) change(dx < 0 ? 1 : -1)
          touch.current = null
        }}>
        <img key={photo.file} src={`assets/galeria/${photo.file}.webp`} alt={photo.title} draggable={false} />
      </div>
      <figcaption id="photo-caption" aria-live="polite">
        <button className="circle" aria-label="Foto anterior" hidden={items.length === 1} onClick={() => change(-1)}><ArrowLeft /></button>
        <span>{photo.title}{items.length > 1 && <small>{index + 1} / {items.length}</small>}</span>
        <button className="circle" aria-label="Próxima foto" hidden={items.length === 1} onClick={() => change(1)}><ArrowRight /></button>
      </figcaption>
    </figure>
  </dialog>
}

function CircularGallery({ items }: { items: Photo[] }) {
  const root = useRef<HTMLDivElement>(null)
  const arc = useRef<ReturnType<typeof setupArc> | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const [active, select] = useState(0)
  const [viewer, showViewer] = useState<number | null>(null)
  const count = items.length
  const slots = count <= 1 ? count : Math.ceil(8 / count) * count
  useLayoutEffect(() => {
    const controller = setupArc(root.current!, count, select)
    arc.current = controller
    return () => controller.dispose()
  }, [count])

  return <>
    <div className="photo-arc" ref={root} role="group" aria-label="Fotos da médica e dos consultórios">
      {Array.from({ length: slots }, (_, i) => {
        const index = i % count
        const photo = items[index]
        return <button key={i} type="button" tabIndex={i === 0 ? 0 : -1}
          aria-haspopup="dialog" aria-label={'Ampliar foto · ' + photo.title}
          onClick={e => {
            opener.current = e.currentTarget
            arc.current?.centerPhoto(i)
            showViewer(index)
          }}>
          <img src={`assets/galeria/${photo.file}-640.webp`} loading="lazy" alt={photo.title} draggable={false} style={{opacity: 1}} />
        </button>
      })}
    </div>
    <div className="gallery-controls">
      <button className="circle" hidden={count === 1} aria-label="Foto anterior" onClick={() => arc.current?.advance(-1)}><ArrowLeft /></button>
      <p aria-live="polite" aria-atomic="true">{count > 1 && <small>{active + 1} / {count}</small>}{items[active].title}</p>
      <button className="circle" hidden={count === 1} aria-label="Próxima foto" onClick={() => arc.current?.advance(1)}><ArrowRight /></button>
    </div>
    {viewer !== null && <PhotoViewer items={items} initial={viewer} onClose={() => {
      showViewer(null)
      opener.current?.focus({ preventScroll: true })
    }} />}
  </>
}

export function Gallery() {
  const [category, setCategory] = useState('Todos')
  const filtered = category === 'Todos' ? photos : photos.filter(photo => photo.category === category)
  useEffect(() => {
    const link = document.querySelector<HTMLAnchorElement>('a[href="#galeria"]')!
    link.hidden = false
    return () => { link.hidden = true }
  }, [])
  return <section id="galeria" className="gallery section" aria-labelledby="gallery-title">
    <div className="wrap">
      <p className="eyebrow">Galeria</p>
      <h2 id="gallery-title">Nos <em>consultórios</em></h2>
      <div className="filters" role="group" aria-label="Filtrar fotos">
        {categories.map(name => <button key={name} aria-pressed={name === category} onClick={() => setCategory(name)}>{name}</button>)}
      </div>
      <p className="hint">{filtered.length > 1 ? 'Arraste para navegar. Toque na foto para ampliar.' : 'Toque na foto para ampliar.'}</p>
    </div>
    <CircularGallery key={category} items={filtered} />
  </section>
}

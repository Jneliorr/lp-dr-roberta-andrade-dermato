import { useEffect, useState, useRef } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronsLeftRight, Maximize2, X } from 'lucide-react'

const cases = [
  { id: 1, title: 'Toxina botulínica e preenchimento', post: 'DdFKQIQCZxY',
    area: 'Dermatologia estética', treatment: 'Toxina botulínica e preenchimento',
    text: 'Acompanhamento de dois procedimentos no mesmo rosto. Observe a região entre as sobrancelhas e os sulcos ao redor da boca.' },
  { id: 2, title: 'Linhas de expressão na testa', post: 'DcPGq7Ajso-',
    area: 'Dermatologia estética', treatment: 'Toxina botulínica',
    text: 'Neste caso de dermatologia masculina, a publicação mostra a região da testa antes e depois da aplicação de toxina botulínica.' },
  { id: 3, title: 'NCTF e toxina botulínica', post: 'DZI3u1nJtHp',
    area: 'Dermatologia estética', treatment: 'Toxina botulínica',
    text: 'A publicação da médica apresenta o acompanhamento de um paciente que associou NCTF e toxina botulínica.' },
  { id: 5, title: 'Tratamento de melasma em casa', post: 'Deh4izmiTA7',
    area: 'Dermatologia clínica', treatment: 'Melasma e manchas',
    text: 'Acompanhamento de uma paciente que optou por iniciar o cuidado do melasma apenas com rotina domiciliar individualizada, sem procedimentos em consultório nessa etapa.' },
  { id: 6, title: 'Toxina botulínica com naturalidade', post: 'DXcsYdNCWCn',
    area: 'Dermatologia estética', treatment: 'Toxina botulínica',
    text: 'Aplicação estratégica de toxina botulínica respeitando a expressão natural. A publicação também mostra outros ângulos da testa, dos pés de galinha e do sorriso.' }
]
const path = (id: number, stage: string) => `assets/resultados/${id}-${stage}.webp`

async function checkPair(item: typeof cases[number]) {
  try {
    const ratios = await Promise.all(['antes', 'depois'].map(async stage => {
      const image = new Image()
      image.src = path(item.id, stage)
      await image.decode()
      return image.naturalWidth / image.naturalHeight
    }))
    return Math.abs(ratios[0] - ratios[1]) <= .001
  } catch { return false }
}

export function Comparisons() {
  const [items, setItems] = useState<typeof cases>([])
  const viewer = useRef<HTMLDialogElement>(null)
  const [active, select] = useState(0)
  const [cut, setCut] = useState(50)
  useEffect(() => {
    if (items.length && location.hash === '#resultados') {
      document.getElementById('resultados')?.scrollIntoView({ behavior: 'instant' })
    }
  }, [items])
  useEffect(() => {
    let mounted = true
    const nav = document.querySelector<HTMLAnchorElement>('a[href="#resultados"]')!
    Promise.all(cases.map(checkPair)).then(valid => {
      if (!mounted) return
      setItems(cases.filter((_, index) => valid[index]))
      nav.hidden = !valid.some(Boolean)
    })
    return () => { mounted = false; nav.hidden = true }
  }, [])
  if (!items.length) return null
  const item = items[active]
  const comparison = (
      <figure className="slice" key={item.id}>
        <img src={path(item.id,'depois')} alt={'Depois · ' + item.title} />
        <img className="before" src={path(item.id,'antes')} alt={'Antes · ' + item.title}
          style={{ clipPath: `inset(0 ${100-cut}% 0 0)` }} />
        <span className="tag" hidden={cut < 30}>Antes</span>
        <span className="tag after" hidden={cut > 70}>Depois</span>
        <span className="handle" style={{left: cut + '%'}}><ChevronsLeftRight aria-hidden /></span>
        <input type="range" min="0" max="100" value={cut} onChange={e => setCut(e.currentTarget.valueAsNumber)}
          aria-label={'Comparar fotos · ' + item.title} aria-describedby="compare-help results-note"
          aria-valuetext={cut + '% antes, ' + (100 - cut) + '% depois'} />
      </figure>
  )
  function change(direction: number) {
    select((active + direction + items.length) % items.length)
    setCut(50)
  }
  return <section className="comparisons section" id="resultados" aria-labelledby="results-title">
    <div className="wrap comparison-grid">
      <div className="comparison-heading">
        <p className="eyebrow">Casos clínicos</p>
        <h2 id="results-title">Antes <em>e depois</em></h2>
        <p id="compare-help">Deslize a linha para comparar as duas fotos.</p>
      </div>
      <div className="case-photo">
        {comparison}
        <button className="expand-case circle" aria-label="Ampliar comparação" aria-haspopup="dialog"
          onClick={() => viewer.current?.showModal()}><Maximize2 aria-hidden /></button>
      </div>
      <dialog ref={viewer} className="case-viewer" aria-label={'Comparação ampliada · ' + item.title}
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div>
          <button aria-label="Fechar comparação" className="circle" onClick={() => viewer.current?.close()}><X aria-hidden /></button>
          {comparison}
        </div>
      </dialog>
      <div className="case-info">
        <div className="case-nav">
          <button className="circle" onClick={() => change(-1)} aria-label="Caso anterior"><ArrowLeft /></button>
          {items.map((entry, index) => (
            <button key={entry.id} className="case-thumb" aria-label={'Ver caso ' + (index + 1) + ' · ' + entry.title}
              aria-pressed={active === index} onClick={() => change(index - active)}>
              <img alt="" src={path(entry.id, 'antes')} width="46" height="58" />
            </button>
          ))}
          <button className="circle" onClick={() => change(1)} aria-label="Próximo caso"><ArrowRight /></button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </div>
        <div className="case-links">
          <a className="text-link" target="_blank" rel="noreferrer" href={'https://www.instagram.com/p/' + item.post + '/'}>Publicação original <ArrowUpRight size={16} /></a>
          {item.id === 2 &&
            <a className="text-link" target="_blank" rel="noreferrer" href="https://www.instagram.com/p/DdpNJcfiYcw/?img_index=1">Mais sobre toxina em homens <ArrowUpRight size={16} /></a>
          }
        </div>
        <p id="results-note">A expressão, a luz e o ângulo variam entre as fotos. A médica avalia a causa das linhas, dos sulcos e das manchas antes de indicar um tratamento. A resposta varia conforme cada pele e pode ser menor que a esperada. A toxina pode causar queda da pálpebra e o preenchimento pode provocar inchaço ou hematomas.</p>
        <button className="button" data-booking data-treatment={item.treatment} data-area={item.area} aria-haspopup="dialog">Agendar avaliação <ArrowUpRight size={18} /></button>
      </div>
    </div>
    <div className="wrap clinical-posts">
      <h3>Na consulta com a Dra. Roberta</h3>
      <div>
        <a href="https://www.instagram.com/p/DbrCpocpbMI/" target="_blank" rel="noreferrer">
          <img src="assets/resultados/4-reel.jpg" alt="Antes e depois da aplicação de toxina na testa" width="360" height="640" loading="lazy" />
          <span>Linhas de expressão<small>Ver caso em vídeo no Instagram</small></span><ArrowUpRight aria-hidden />
        </a>
        <a href="https://www.instagram.com/p/Dg8YwcoTS4w/" target="_blank" rel="noreferrer">
          <img src="assets/resultados/consulta.webp" alt="Dra. Roberta em consulta online" loading="lazy" /><span>Primeira aplicação de toxina<small>Trecho de uma consulta online</small></span><ArrowUpRight aria-hidden />
        </a>
        <a href="https://www.instagram.com/p/DgyENWzzfmZ/" target="_blank" rel="noreferrer">
          <img src="assets/resultados/led.webp" alt="Dra. Roberta durante uma sessão de LED" loading="lazy" /><span>Cuidados com a pele<small>Atendimento com LED Fotoage BlueLift</small></span><ArrowUpRight aria-hidden />
        </a>
      </div>
    </div>
  </section>
}

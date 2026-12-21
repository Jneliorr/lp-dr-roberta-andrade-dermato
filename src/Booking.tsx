import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowLeft, ArrowUpRight, ChevronRight, MessageCircle, X } from 'lucide-react'

const mainPhone = '5521983783178'
const areas = ['Dermatologia estética', 'Dermatologia clínica', 'Cabelos e unhas', 'Primeira consulta', '']
const units = ['Niterói', 'São Gonçalo', '']
const unitNames = ['Icaraí · Niterói', 'Centro · São Gonçalo', 'Sem preferência']
const phones = new Map(areas.map(name => [name, mainPhone]))
type Booking = { area?: string, treatment?: string, professional?: string, unit?: string }

export function whatsapp(service?: string, treatment?: string, professional?: string, unit?: string) {
  const number = phones.get(service ?? '') ?? mainPhone
  const doctor = professional || 'Dra. Roberta Andrade'
  let message = 'Olá! Conheci a ' + doctor + ' pelo site. '
  if (service) {
    const type = service === 'Primeira consulta' ? 'minha primeira consulta' : 'uma consulta de ' + service.toLowerCase()
    message += 'Gostaria de agendar ' + type + (professional ? ' com a doutora' : '')
    if (unit) message += ' em ' + unit
    message += '.'
    if (treatment) message += ' Tenho interesse em ' + treatment.toLowerCase() + '.'
    message += ' Quais são os horários disponíveis?'
  } else {
    message += 'Tenho dúvidas e gostaria de ajuda para escolher um atendimento' + (unit ? ' em ' + unit : '') + '.'
  }
  return 'https://wa.me/' + number + '?text=' + encodeURIComponent(message)
}

type Metric = { event: 'abrir_agendamento' | 'clique_whatsapp', area: string }
declare global { interface Window { dataLayer?: unknown[] } }

function track(metric: Metric) {
  (window.dataLayer ??= []).push(metric)
}

function BookingLink({ area, treatment, professional, unit, label }: Booking & {label: string}) {
  return <a href={whatsapp(area, treatment, professional, unit)} target="_blank" rel="noreferrer"
    data-area={area || 'geral'} onClick={e => e.currentTarget.closest('dialog')?.close()}>
    {label}<ArrowUpRight size={18} aria-hidden />
  </a>
}

export function BookingOptions({ booking = {}, onChoose }: {
  booking?: Booking, onChoose?: (area: string) => void
}) {
  return <div className="booking-options">
    {areas.map(area => {
      const label = area || 'Ainda tenho dúvidas'
      if (booking.unit) return <BookingLink key={area} {...booking} area={area} label={label} />
      return <button key={area} data-area={area} {...(onChoose
        ? { onClick: () => onChoose(area) }
        : { 'data-booking': '', 'aria-haspopup': 'dialog' as const })}>
        {label}<ChevronRight size={18} aria-hidden />
      </button>
    })}
  </div>
}

export function BookingDialog() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [request, setRequest] = useState<Booking>({})
  const [fromList, setFromList] = useState(false)
  const { area, unit, professional, treatment } = request
  const choosingUnit = area !== undefined
  function open(context: Booking) {
    const modal = dialog.current
    if (!modal || modal.open) return
    setRequest(context)
    setFromList(false)
    modal.showModal()
    track({ event: 'abrir_agendamento', area: 'geral' })
  }
  useLayoutEffect(() => {
    const modal = dialog.current!
    if (!modal.open) return
    modal.scrollTop = 0
    modal.querySelector('h2')?.focus({ preventScroll: true })
  }, [request])
  useLayoutEffect(() => {
    const triggers = document.querySelectorAll<HTMLElement>('[data-booking]')
    triggers.forEach(link => link.setAttribute('aria-haspopup', 'dialog'))
    document.querySelectorAll<HTMLAnchorElement>('a[href^="https://wa.me/"]:not([data-area]):not([data-booking])').forEach(link => {
      link.href = whatsapp()
      link.dataset.area = 'geral'
      link.target = '_blank'
      link.rel = 'noreferrer'
    })
    function click(event: globalThis.MouseEvent) {
      if (!(event.target instanceof Element)) return
      const trigger = event.target.closest<HTMLElement>('[data-booking]')
      if (trigger) {
        event.preventDefault()
        const { area, treatment, professional, unit } = trigger.dataset
        open({ area, treatment, professional, unit })
        return
      }
      const link = event.target.closest<HTMLAnchorElement>('a[href^="https://wa.me/"]')
      if (link) track({ event: 'clique_whatsapp', area: link.dataset.area || 'geral' })
    }
    document.addEventListener('click', click)
    return () => {
      document.removeEventListener('click', click)
      triggers.forEach(link => link.removeAttribute('aria-haspopup'))
    }
  }, [])

  function closeOutside(e: MouseEvent<HTMLDialogElement>) {
    const bounds = e.currentTarget.getBoundingClientRect()
    if (e.target === e.currentTarget && (e.clientX < bounds.left || e.clientX >= bounds.right ||
      e.clientY < bounds.top || e.clientY >= bounds.bottom)) e.currentTarget.close()
  }
  return <>
    <button className="floating-whatsapp" aria-label="Escolher atendimento pelo WhatsApp"
      aria-haspopup="dialog" onClick={() => open({})}><MessageCircle size={26} aria-hidden /></button>
    <dialog ref={dialog} className="booking-dialog" aria-labelledby="booking-title"
      aria-describedby="booking-intro" onClick={closeOutside}>
      <div>
        <button className="circle close-booking" aria-label="Fechar agendamento" onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden />
        </button>
        <p className="booking-label"><MessageCircle size={16} aria-hidden /> WhatsApp</p>
        <h2 id="booking-title" tabIndex={-1}>{choosingUnit
          ? <>Qual consultório <em>você prefere?</em></>
          : <>Como podemos <em>cuidar de você?</em></>}</h2>
        <p id="booking-intro">{choosingUnit
          ? <>{treatment || area || 'Dúvidas sobre o atendimento'} · Selecione a unidade para conversar pelo WhatsApp.</>
          : unit ? 'Escolha o atendimento em ' + unit + ' e fale com a equipe.'
          : professional ? 'Escolha uma área para consultar a disponibilidade da ' + professional + '.'
          : 'Escolha o atendimento e, em seguida, o consultório.'}</p>
        {choosingUnit ? <>
          <div className="booking-options">
            {units.map((place, i) => <BookingLink key={place} {...request} unit={place} label={unitNames[i]} />)}
          </div>
          {fromList && <button className="back" onClick={() => setRequest({ professional })}>
            <ArrowLeft size={16} aria-hidden /> Voltar aos atendimentos</button>}
        </> : <BookingOptions booking={request} onChoose={selected => {
          setFromList(true)
          setRequest({ ...request, area: selected })
        }} />}
      </div>
    </dialog>
  </>
}

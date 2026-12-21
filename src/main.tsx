import { createRoot } from 'react-dom/client'
import { Gallery } from './Gallery'
import { Comparisons } from './Comparisons'
import { BookingDialog, BookingOptions } from './Booking'

createRoot(document.getElementById('gallery-root')!).render(<Gallery />)
createRoot(document.getElementById('contact-options')!).render(<BookingOptions />)
createRoot(document.getElementById('booking-root')!).render(<BookingDialog />)

const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const comparisons = document.getElementById('local-comparisons')
if (local && comparisons) createRoot(comparisons).render(<Comparisons />)

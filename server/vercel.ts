/* Pintu masuk API di Vercel; di laptop dipakai mulai.ts. */
import { getRequestListener } from '@hono/node-server'
import { api } from './api.ts'

export default getRequestListener(api.fetch)

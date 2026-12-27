declare module 'web-push' {
  type Langganan = { endpoint: string; keys: { p256dh: string; auth: string } }
  type Pilihan = { vapidDetails: { subject: string; publicKey: string; privateKey: string }; TTL?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; timeout?: number }
  export function sendNotification(langganan: Langganan, isi: string, pilihan: Pilihan): Promise<{ statusCode: number }>
  export function generateRequestDetails(langganan: Langganan, isi: string, pilihan: Pilihan): { endpoint: string; headers: Record<string, string>; body: Uint8Array | null }
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string }
}

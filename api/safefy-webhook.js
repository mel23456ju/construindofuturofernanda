export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const FB_PIXEL_ID = '28252040934472100';
  const FB_ACCESS_TOKEN = 'EAAUUUjCZAP4sBTBUv0G7uBtCnCN7hx0UR8rIBUtKZC0BL8umeQZAgXVZAMRQ5dYRm6KXQ1nrua2CzFY1g0IdFJMAH4bwmtohIV1ztQc2qkGZBNG6ZCYDnSwlEjTZBNx1pm2y4i5bGBEIXtoN3PWZCZCzSRZAuDPTkknzY85ZBhE51tQmZAZB2LttcKBmOo32ioekY4gZDZD';
  const TT_PIXEL_ID = 'DC7GD9BC77U703IH1IG0';
  const TT_ACCESS_TOKEN = 'dc9223f264c27369c4a771254f9e4046e1b2b0f9';
  const UTMIFY_TOKEN = 'Y9pAKZhZ9G9jOedR9UVWZDYSYfO89TeLLIzV';

  try {
    const event = req.body;
    const eventType = (event.type || '').toLowerCase();

    if (eventType === 'payment.completed') {

      const transactionId = event.data?.id || '';
      const amountCents = event.data?.amount || 0;
      const amountBRL = amountCents / 100;

      if (transactionId && amountBRL > 0) {
        try {
          await fetch('https://graph.facebook.com/v18.0/' + FB_PIXEL_ID + '/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              data: [{
                event_name: 'Purchase',
                event_time: Math.floor(Date.now() / 1000),
                action_source: 'website',
                event_id: 'purchase_' + transactionId,
                event_source_url: 'https://construindofuturo.co.ua/fernanda/',
                user_data: {},
                custom_data: {
                  currency: 'BRL',
                  value: amountBRL,
                  content_name: 'Doacao Fernanda',
                  content_category: 'doacao'
                }
              }],
              access_token: FB_ACCESS_TOKEN
            })
          });
        } catch (_) {}

        try {
          await fetch('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Access-Token': TT_ACCESS_TOKEN
            },
            body: JSON.stringify({
              event_source: 'web',
              event_source_id: TT_PIXEL_ID,
              data: [{
                event: 'CompletePayment',
                event_id: 'tt_purchase_' + transactionId,
                event_time: Math.floor(Date.now() / 1000),
                page: {
                  url: 'https://construindofuturo.co.ua/fernanda/'
                },
                properties: {
                  currency: 'BRL',
                  value: String(amountBRL),
                  content_type: 'product',
                  contents: [{ content_id: 'doacao_fernanda', content_name: 'Doacao Fernanda', quantity: 1, price: amountBRL }]
                }
              }]
            })
          });
        } catch (_) {}

        try {
          const nowUtc = new Date();
          const utmifyDate = nowUtc.getUTCFullYear() + '-' + String(nowUtc.getUTCMonth()+1).padStart(2,'0') + '-' + String(nowUtc.getUTCDate()).padStart(2,'0') + ' ' + String(nowUtc.getUTCHours()).padStart(2,'0') + ':' + String(nowUtc.getUTCMinutes()).padStart(2,'0') + ':' + String(nowUtc.getUTCSeconds()).padStart(2,'0');
          await fetch('https://api.utmify.com.br/api-credentials/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-token': UTMIFY_TOKEN
            },
            body: JSON.stringify({
              orderId: transactionId,
              platform: 'ConstruindoFuturo',
              paymentMethod: 'pix',
              status: 'paid',
              createdAt: utmifyDate,
              approvedDate: utmifyDate,
              refundedAt: null,
              customer: {
                name: 'Construindo Futuro',
                email: 'doacao@construindofuturo.co.ua',
                phone: null,
                document: '12345678909',
                country: 'BR'
              },
              products: [{
                id: 'doacao_fernanda',
                name: 'Doacao Fernanda',
                planId: null,
                planName: 'Doacao',
                quantity: 1,
                priceInCents: amountCents
              }],
              trackingParameters: {},
              commission: {
                totalPriceInCents: amountCents,
                gatewayFeeInCents: 0,
                userCommissionInCents: amountCents
              }
            })
          });
        } catch (_) {}
      }
    }
  } catch (_) {}

  res.status(200).json({ received: true });
}

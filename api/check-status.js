export default async function handler(req, res) {
  const SAFEFY_API_URL = 'https://api-payment.safefypay.com.br/v1/transactions';
  const SAFEFY_PUBLIC_KEY = 'pk_production_55252a17ad1cfc1d9632c8704e2fb947f8233fc40d174a98';
  const SAFEFY_SECRET_KEY = 'sk_production_a3fb186f7665201f5730c68a3279e83e3010c1d68e17de3459132ffa9bfbafb1';
  const FB_PIXEL_ID = '28252040934472100';
  const FB_ACCESS_TOKEN = 'EAAUUUjCZAP4sBTBUv0G7uBtCnCN7hx0UR8rIBUtKZC0BL8umeQZAgXVZAMRQ5dYRm6KXQ1nrua2CzFY1g0IdFJMAH4bwmtohIV1ztQc2qkGZBNG6ZCYDnSwlEjTZBNx1pm2y4i5bGBEIXtoN3PWZCZCzSRZAuDPTkknzY85ZBhE51tQmZAZB2LttcKBmOo32ioekY4gZDZD';
  const TT_PIXEL_ID = 'DC7GD9BC77U703IH1IG0';
  const TT_ACCESS_TOKEN = 'dc9223f264c27369c4a771254f9e4046e1b2b0f9';
  const UTMIFY_TOKEN = 'Y9pAKZhZ9G9jOedR9UVWZDYSYfO89TeLLIzV';

  const orderId = req.query.order_id;

  if (!orderId) {
    res.status(400).json({ status: 'error', message: 'order_id obrigatorio' });
    return;
  }

  try {
    const response = await fetch(SAFEFY_API_URL + '/' + encodeURIComponent(orderId), {
      method: 'GET',
      headers: {
        'X-Api-Key': SAFEFY_PUBLIC_KEY,
        'X-Api-Secret': SAFEFY_SECRET_KEY,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      res.status(200).json({ status: 'pending' });
      return;
    }

    const json = await response.json();
    const status = (json.data?.status || '').toLowerCase();

    if (status === 'completed') {

      const amountCents = json.data?.amount || 0;
      const amountBRL = amountCents / 100;

      const fbp = req.query.fbp || '';
      const fbc = req.query.fbc || '';
      const clientIp = (req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '').split(',')[0].trim();
      const userAgent = req.headers['user-agent'] || '';

      const userData = {};
      if (fbp) userData.fbp = fbp;
      if (fbc) userData.fbc = fbc;
      if (clientIp) userData.client_ip_address = clientIp;
      if (userAgent) userData.client_user_agent = userAgent;

      try {
        await fetch('https://graph.facebook.com/v18.0/' + FB_PIXEL_ID + '/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: [{
              event_name: 'Purchase',
              event_time: Math.floor(Date.now() / 1000),
              action_source: 'website',
              event_id: 'purchase_' + orderId,
              event_source_url: req.query.page_url || 'https://construindofuturo.co.ua/fernanda/',
              user_data: userData,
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
              event_id: 'tt_purchase_' + orderId,
              event_time: Math.floor(Date.now() / 1000),
              user: {
                ip: clientIp || undefined,
                user_agent: userAgent || undefined
              },
              page: {
                url: req.query.page_url || 'https://construindofuturo.co.ua/fernanda/'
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
        const priceInCents = Math.round(amountBRL * 100);
        await fetch('https://api.utmify.com.br/api-credentials/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-token': UTMIFY_TOKEN
          },
          body: JSON.stringify({
            orderId: orderId,
            platform: 'ConstruindoFuturo',
            paymentMethod: 'pix',
            status: 'paid',
            createdAt: utmifyDate,
            approvedDate: utmifyDate,
            refundedAt: null,
            customer: {
              name: req.query.nome || 'Construindo Futuro',
              email: 'doacao@construindofuturo.co.ua',
              phone: req.query.telefone || null,
              document: '12345678909',
              country: 'BR',
              ip: clientIp || null
            },
            products: [{
              id: 'doacao_fernanda',
              name: 'Doacao Fernanda',
              planId: null,
              planName: 'Doacao',
              quantity: 1,
              priceInCents: priceInCents
            }],
            trackingParameters: {
              src: req.query.utm_source || null,
              sck: req.query.sck || null,
              utm_source: req.query.utm_source || null,
              utm_campaign: req.query.utm_campaign || null,
              utm_medium: req.query.utm_medium || null,
              utm_content: req.query.utm_content || null,
              utm_term: req.query.utm_term || null
            },
            commission: {
              totalPriceInCents: priceInCents,
              gatewayFeeInCents: 0,
              userCommissionInCents: priceInCents
            }
          })
        });
      } catch (_) {}

      res.status(200).json({ status: 'paid', amount: amountBRL });
    } else if (status === 'failed' || status === 'cancelled' || status === 'expired' || status === 'refunded') {
      res.status(200).json({ status: 'expired' });
    } else {
      res.status(200).json({ status: 'pending' });
    }
  } catch (e) {
    res.status(200).json({ status: 'pending' });
  }
}

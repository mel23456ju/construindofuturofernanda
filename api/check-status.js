export default async function handler(req, res) {
  const SAFEFY_API_URL = 'https://api-payment.safefypay.com.br/v1/transactions';
  const SAFEFY_PUBLIC_KEY = 'pk_production_348138bb967b49ac7a1f68a7f31a78512e66e4e8869b76b0';
  const SAFEFY_SECRET_KEY = 'sk_production_90f4c5ae532f293c1b12f431c8541e9899cb88c6c11f682340641e1d53cd8fd7';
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

      const clientIp = (req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '').split(',')[0].trim();
      const userAgent = req.headers['user-agent'] || '';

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
                url: req.query.page_url || 'https://construindofuturofernanda.vercel.app/'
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

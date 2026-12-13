import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const SITEHUB_API_HOST = 'https://api.sitehub.io';
const INTER_CDN_HOST = 'https://inter-cdn.com';
const UPSTREAM_SITE_ORIGIN = 'https://agastyaeducation.com';

const ATTRIBUTE_CAPTCHA_TYPE = 127;
const ATTRIBUTE_CAPTCHA_TURNSTILE_SECRET = 130;

const CDN_HOSTS = [
  'https://inter-cdn.com',
  'https://cdn1.site-media.eu',
  'https://cdn2.site-media.eu',
  'https://cdn3.site-media.eu',
  'https://cdn4.site-media.eu',
  'https://cdn5.site-media.eu',
  'https://cdn6.site-media.eu',
  'https://cdn7.site-media.eu',
  'https:\\/\\/inter-cdn.com',
  'https:\\/\\/cdn1.site-media.eu',
  'https:\\/\\/cdn2.site-media.eu',
  'https:\\/\\/cdn3.site-media.eu',
  'https:\\/\\/cdn4.site-media.eu',
  'https:\\/\\/cdn5.site-media.eu',
  'https:\\/\\/cdn6.site-media.eu',
  'https:\\/\\/cdn7.site-media.eu',
];

const BLOCKED_ROOT_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
  '/README.md',
  '/api.php',
]);

const PROXY_ASSET_PREFIXES = ['/webcard/', '/css/', '/images/', '/js/', '/g/'];

const app = express();
app.disable('x-powered-by');

app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));

// Normalize Windows-style backslashes present in some exported HTML links
app.use((req, _res, next) => {
  const qIndex = req.url.indexOf('?');
  const rawPath = qIndex === -1 ? req.url : req.url.slice(0, qIndex);
  const query = qIndex === -1 ? '' : req.url.slice(qIndex);

  if (rawPath.includes('\\') || /%5c/i.test(rawPath)) {
    const normalizedPath = rawPath
      .replace(/%5c/gi, '/')
      .replace(/\\+/g, '/')
      .replace(/\/{2,}/g, '/');
    req.url = normalizedPath + query;
  }
  next();
});

// Prevent direct static access to server configuration/source files
app.use((req, res, next) => {
  if (BLOCKED_ROOT_FILES.has(req.path)) {
    return res.status(404).send('Not Found');
  }
  next();
});

function buildSafeUrl(baseOrigin, subPath) {
  const cleanSubPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
  const target = new URL(cleanSubPath, baseOrigin);
  if (target.origin !== baseOrigin) {
    throw new Error('Invalid proxy target origin');
  }
  return target;
}

async function handleFormSubmission(req) {
  const body = req.body || {};
  const rawFormId = body.id;

  if (!rawFormId || !/^\d+$/.test(String(rawFormId))) {
    return { status: 400, body: 'Invalid form submission' };
  }

  const formId = String(rawFormId);
  const configUrl = buildSafeUrl(SITEHUB_API_HOST, `/website/elements/${formId}`);
  const configRes = await fetch(configUrl);
  if (!configRes.ok) {
    return { status: 400, body: 'Could not load form configuration' };
  }

  const formConfig = await configRes.json();
  const formFields = body[`form_${formId}`] || {};
  const children = Array.isArray(formConfig?.children) ? formConfig.children : [];

  let isValid = false;
  let status = 400;
  let responseBody = 'Validation failed';

  for (const [fieldName, fieldData] of Object.entries(formFields)) {
    const fieldId = fieldName.replace('ed-f-', '');
    let isTurnstileCaptcha = false;
    let turnstileSecret = null;

    for (const formFieldConfig of children) {
      if (String(formFieldConfig.id) === fieldId && formFieldConfig.type === 'form-captcha') {
        const attributes = formFieldConfig?.formItem?.values || [];
        for (const attribute of attributes) {
          if (attribute.attribute === ATTRIBUTE_CAPTCHA_TYPE) {
            isTurnstileCaptcha = attribute.value === 'external';
          } else if (attribute.attribute === ATTRIBUTE_CAPTCHA_TURNSTILE_SECRET) {
            turnstileSecret = attribute.value;
          }
        }
      }
    }

    if (fieldData && typeof fieldData === 'object' && 'hash' in fieldData && 'text' in fieldData) {
      const clean = String(fieldData.text || '').trim().toUpperCase();
      const hashedText = crypto.createHash('sha256').update(clean).digest('hex');
      if (hashedText !== fieldData.hash) {
        isValid = false;
        status = 400;
        responseBody = 'Wrong security code';
        break;
      }
      isValid = true;
      status = 200;
      responseBody = `<div class="wv-message wv-success">${formConfig?.form?.successMessage || 'Thank you for your message.'}</div>`;
    } else if (isTurnstileCaptcha) {
      const verifyBody = new URLSearchParams({
        secret: String(turnstileSecret || ''),
        response: String(fieldData || ''),
      });
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: verifyBody.toString(),
      });
      if (!verifyRes.ok) {
        isValid = false;
        status = 400;
        responseBody = 'Could not validate captcha';
        break;
      }
      const verifyJson = await verifyRes.json();
      if (!verifyJson.success) {
        isValid = false;
        status = 400;
        const codes = Array.isArray(verifyJson['error-codes']) ? verifyJson['error-codes'].join(', ') : 'unknown';
        responseBody = `Captcha validation failed: ${codes}`;
        break;
      }
      isValid = true;
      status = 200;
      responseBody = `<div class="wv-message wv-success">${formConfig?.form?.successMessage || 'Thank you for your message.'}</div>`;
    }
  }

  if (isValid && typeof formConfig?.form?.redirectTo === 'string' && formConfig.form.redirectTo) {
    responseBody = `<script type="text/javascript">window.setTimeout(function() { window.location.href=${JSON.stringify(formConfig.form.redirectTo)}; }, 1000);</script>`;
    status = 200;
  }

  return { status, body: responseBody };
}

function isTextContentType(contentType) {
  return /^(text\/|application\/(json|javascript|xml|xhtml\+xml))/i.test(contentType);
}

// Direct contact and admissions inquiry endpoint
app.post('/api/contact', (req, res) => {
  const { subject, name, phone, email, message, privacyAccepted } = req.body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Please enter your full name.' });
  }
  if ((!phone || !String(phone).trim()) && (!email || !String(email).trim())) {
    return res.status(400).json({ error: 'Please provide a phone number or email address.' });
  }
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Please enter your message.' });
  }
  if (!privacyAccepted) {
    return res.status(400).json({ error: 'Please accept the Privacy Policy before submitting.' });
  }

  console.log('[Contact Inquiry]', {
    receivedAt: new Date().toISOString(),
    subject: String(subject || 'General Inquiry').trim().slice(0, 120),
    name: name.trim().slice(0, 120),
    phone: String(phone || '').trim().slice(0, 40),
    email: String(email || '').trim().slice(0, 120),
  });

  return res.status(200).json({
    ok: true,
    message:
      'Thank you for contacting Agastya International School. Your inquiry has been received—our admissions office will reach out shortly.',
  });
});

// Node.js replacement for api.php proxy and form handler
app.all(/^\/api\.php(\/.*)?$/, async (req, res) => {
  try {
    const subPath = req.originalUrl.replace(/^\/api\.php/, '') || '/';

    if (req.method === 'POST' && subPath.includes('/form_container/submit')) {
      const result = await handleFormSubmission(req);
      return res.status(result.status).send(result.body);
    }

    const baseOrigin = subPath.startsWith('/images') ? INTER_CDN_HOST : SITEHUB_API_HOST;
    const targetUrl = buildSafeUrl(baseOrigin, subPath);

    const fetchOptions = {
      method: req.method,
      redirect: 'follow',
    };

    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      const reqContentType = (req.headers['content-type'] || '').split(';')[0].trim();
      if (reqContentType === 'application/json') {
        fetchOptions.headers = { 'Content-Type': 'application/json; charset=UTF-8' };
        fetchOptions.body = JSON.stringify(req.body || {});
      } else {
        fetchOptions.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
        fetchOptions.body = new URLSearchParams(req.body || {}).toString();
      }
    }

    const upstream = await fetch(targetUrl, fetchOptions);
    const contentType = upstream.headers.get('content-type') || 'text/plain';
    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);

    if (isTextContentType(contentType)) {
      let text = await upstream.text();
      for (const host of CDN_HOSTS) {
        text = text.split(host).join('/api.php');
      }
      return res.send(text);
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    return res.send(buffer);
  } catch (err) {
    console.error('[api.php proxy error]', err.message);
    return res.status(502).send('Upstream API unavailable');
  }
});

// Serve local static HTML pages and assets
app.use(
  express.static(__dirname, {
    index: 'index.html',
    extensions: ['html'],
    dotfiles: 'ignore',
  })
);

// Proxy missing Sitejet static assets (/webcard, /css, /images, /js, /g) from upstream site
app.get(/^\/(webcard|css|images|js|g)\/.+/, async (req, res) => {
  try {
    const allowed = PROXY_ASSET_PREFIXES.some((prefix) => req.path.startsWith(prefix));
    if (!allowed) {
      return res.status(404).send('Not Found');
    }

    const targetUrl = buildSafeUrl(UPSTREAM_SITE_ORIGIN, req.url);
    const upstream = await fetch(targetUrl, { redirect: 'follow' });

    const contentType = upstream.headers.get('content-type');
    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }
    const cacheControl = upstream.headers.get('cache-control');
    if (cacheControl) {
      res.setHeader('Cache-Control', cacheControl);
    }

    res.status(upstream.status);
    const buffer = Buffer.from(await upstream.arrayBuffer());
    return res.send(buffer);
  } catch (err) {
    console.error('[asset proxy error]', err.message);
    return res.status(502).send('Asset unavailable');
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Agastya International School server listening on http://${HOST}:${PORT}`);
});

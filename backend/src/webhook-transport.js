import { lookup as dnsLookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';

// Conservative, not a replacement for an outbound firewall: prohibit special-purpose,
// tunnel, mapped, private and link-local addresses (including mixed DNS answers).
export function isPublicAddress(address) {
  try {
    if (!isIP(address)) return false;
    const parsed = ipaddr.parse(address);
    if (parsed.range() !== 'unicast') return false;
    return parsed.kind() === 'ipv4' || (parsed.match(ipaddr.parse('2000::'), 3) && !parsed.match(ipaddr.parse('2001::'), 23));
  } catch { return false; }
}

export function validateWebhookTarget(url) {
  const target = new URL(url);
  const hostname = target.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
  if (target.protocol !== 'https:' || target.username || target.password || target.hash || target.port ||
      !hostname || isIP(hostname) || hostname === 'localhost' || hostname.endsWith('.localhost')) {
    throw new Error('Webhook target must be a public HTTPS hostname on port 443.');
  }
  return target;
}

function abortable(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new Error('Webhook request timed out.'));
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error('Webhook request timed out.'));
    signal.addEventListener('abort', abort, { once:true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

// Resolve once, reject mixed or unsafe answers, and pin the approved address to the
// actual TLS socket. Hostname/SNI and normal certificate validation remain intact.
export async function safeWebhookTransport(url, options, { resolve = dnsLookup, request = httpsRequest } = {}) {
  const target = validateWebhookTarget(url);
  const records = await abortable(resolve(target.hostname, { all:true, verbatim:true }), options.signal);
  if (!Array.isArray(records) || records.length === 0 || records.length > 100 || records.some(r => !r || !isPublicAddress(r.address) || isIP(r.address) !== r.family)) {
    throw new Error('Webhook destination did not resolve exclusively to public addresses.');
  }
  const selected = records[0];
  return new Promise((resolveResult, reject) => {
    const req = request(target, {
      method:'POST', headers:options.headers, signal:options.signal,
      agent:false, family:selected.family, servername:target.hostname, rejectUnauthorized:true,
      lookup:(_host, lookupOptions, callback) => {
        if (lookupOptions.all) callback(null, [{ address:selected.address, family:selected.family }]);
        else callback(null, selected.address, selected.family);
      },
    }, response => {
      // Never follow redirects or buffer/log untrusted response bodies.
      const status = response.statusCode;
      response.destroy();
      resolveResult({status, body:null});
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

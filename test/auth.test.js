const test = require('node:test');
const assert = require('node:assert/strict');
const { getClientIp, isSecureRequest } = require('../utils/auth');

const buildRequest = (remoteAddress, headers) => ({
  headers,
  ip: remoteAddress,
  secure: false,
  socket: { remoteAddress }
});

test('forwarding headers are honored only from a loopback proxy', () => {
  const headers = {
    'cf-connecting-ip': '203.0.113.10',
    'x-forwarded-for': '198.51.100.20',
    'x-forwarded-proto': 'https'
  };
  assert.equal(getClientIp(buildRequest('127.0.0.1', headers)), '203.0.113.10');
  assert.equal(isSecureRequest(buildRequest('127.0.0.1', headers)), true);
  assert.equal(getClientIp(buildRequest('192.168.1.50', headers)), '192.168.1.50');
  assert.equal(isSecureRequest(buildRequest('192.168.1.50', headers)), false);
});

test('x-forwarded-for is used behind loopback without a Cloudflare header', () => {
  const request = buildRequest('::1', { 'x-forwarded-for': '198.51.100.20, 10.0.0.1' });
  assert.equal(getClientIp(request), '198.51.100.20');
});

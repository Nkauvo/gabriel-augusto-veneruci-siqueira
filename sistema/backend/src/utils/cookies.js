function isHttpsRequest(req) {
  if (!req) return false;
  if (req.secure) return true;
  const proto = req.headers && req.headers['x-forwarded-proto'];
  return typeof proto === 'string' && proto.split(',')[0].trim() === 'https';
}

function getAuthCookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    maxAge: 8 * 60 * 60 * 1000,
    path: '/'
  };
}

function getClearCookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/'
  };
}

module.exports = {
  getAuthCookieOptions,
  getClearCookieOptions
};

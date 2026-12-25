// Workers Static Assets ignores Range. Safari requests small byte ranges to
// probe MP4s and seek. Only the demo needs this handler.
export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 200 || response.headers.get('content-type') !== 'video/mp4') {
      return response;
    }

    const headers = new Headers(response.headers);
    headers.set('Accept-Ranges', 'bytes');
    const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range') ?? '');
    const validator = request.headers.get('If-Range');
    if (
      request.method !== 'GET' ||
      !range ||
      (!range[1] && !range[2]) ||
      (validator && validator !== headers.get('ETag'))
    ) {
      return new Response(response.body, { headers });
    }

    // This is a fixed 4.5 MB asset. Slice the actual bytes, including suffix
    // and open-ended ranges, without relying on a Content-Length header.
    const file = await response.blob();
    const start = range[1] ? Number(range[1]) : Math.max(0, file.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), file.size - 1) : file.size - 1;
    if (start > end) {
      headers.set('Content-Range', `bytes */${file.size}`);
      headers.set('Content-Length', '0');
      return new Response(null, { status: 416, headers });
    }
    headers.set('Content-Range', `bytes ${start}-${end}/${file.size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(file.slice(start, end + 1), { status: 206, headers });
  },
};

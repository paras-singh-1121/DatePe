const DEFAULT_PROD_API_URL = 'https://datepe-0911.onrender.com';

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? '' : DEFAULT_PROD_API_URL)
).replace(/\/+$/, '');

function buildUrl(path) {
  return `${API_BASE}${path}`;
}

async function parseJsonResponse(response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const errorMsg =
      payload?.error?.message || `Request failed with status ${response.status}.`;
    const err = new Error(errorMsg);
    err.code = payload?.error?.code || 'API_ERROR';
    err.status = response.status;
    throw err;
  }
  return payload;
}

export async function fetchApiHealth(signal) {
  const res = await fetch(buildUrl('/api/health'), { signal });
  return parseJsonResponse(res);
}

export async function fetchScoringRubric(signal) {
  const res = await fetch(buildUrl('/api/rubric'), { signal });
  const payload = await parseJsonResponse(res);
  return payload.rubric;
}

export async function analyzeSinglePhotoApi(file, signal) {
  const formData = new FormData();
  formData.append('photo', file);

  const res = await fetch(buildUrl('/api/analyze/single'), {
    method: 'POST',
    body: formData,
    signal,
  });

  const payload = await parseJsonResponse(res);
  return payload.data;
}

export async function analyzeBatchPhotosApi(files, signal) {
  const formData = new FormData();
  files.forEach((file) => formData.append('photos', file));

  const res = await fetch(buildUrl('/api/analyze/batch'), {
    method: 'POST',
    body: formData,
    signal,
  });

  const payload = await parseJsonResponse(res);
  return payload.data;
}

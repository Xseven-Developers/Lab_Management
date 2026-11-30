export const getApiBase = () => {
  const origin = (import.meta.env.VITE_API_URL || localStorage.getItem('lab_api_url') || '').replace(/\/$/, '');
  return `${origin}/api/v1`;
};

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('lab_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
  });
  if (res.status === 401) {
    localStorage.removeItem('lab_token');
    window.location.href = import.meta.env.BASE_URL || '/';
    throw new Error('Session expired');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

export async function apiDownload(path: string, filename: string) {
  const token = localStorage.getItem('lab_token');
  const res = await fetch(`${getApiBase()}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Download failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function apiUpload<T = any>(path: string, file: File): Promise<T> {
  const token = localStorage.getItem('lab_token');
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${getApiBase()}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Upload failed');
  }
  return res.json();
}

/// <reference types="vite/client" />
export const API_BASE_URL = import.meta.env.PROD ? (import.meta.env.VITE_API_BASE_URL ?? '') : '';

export interface Post {
  id: string;
  slug: string;
  title: string;
  body: string;
  tags: string[];
  published: boolean;
  created_at: string;
  updated_at?: string;
}

export interface PaginatedResponse {
  posts: Post[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

async function handleApiError(res: Response, defaultMessage: string) {
  try {
    const data = await res.json();
    if (data.error && data.error.message) {
      return new Error(data.error.message);
    }
  } catch (e) {}
  return new Error(`${defaultMessage} (Status: ${res.status})`);
}

export async function fetchPosts(page = 1, limit = 5, search = '', tag = '', status = 'published'): Promise<PaginatedResponse> {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
  });
  if (search) params.append('search', search);
  if (tag) params.append('tag', tag);
  if (status) params.append('status', status);

  const res = await fetch(`${API_BASE_URL}/posts?${params.toString()}`, {
    credentials: 'init' in Request.prototype ? 'include' : undefined,
  });
  if (!res.ok) throw await handleApiError(res, 'Failed to fetch posts');
  return res.json();
}

export async function fetchPost(id: string): Promise<Post> {
  const res = await fetch(`${API_BASE_URL}/posts/${id}`);
  if (!res.ok) {
    if (res.status === 404) throw new Error('Post not found');
    throw await handleApiError(res, 'Failed to fetch post');
  }
  return res.json();
}

export async function loginApi(email: string, password: string) {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    credentials: 'init' in Request.prototype ? 'include' : undefined,
  });
  if (!res.ok) throw await handleApiError(res, 'Login failed');
  return res.json();
}

export async function logoutApi() {
  await fetch(`${API_BASE_URL}/auth/logout`, { method: 'POST', credentials: 'init' in Request.prototype ? 'include' : undefined });
}

export async function getMeApi() {
  const res = await fetch(`${API_BASE_URL}/auth/me`, { credentials: 'init' in Request.prototype ? 'include' : undefined });
  if (!res.ok) throw await handleApiError(res, 'Not authenticated');
  return res.json();
}

export async function createPostApi(title: string, body: string, tags: string[] = [], published: boolean = true): Promise<Post> {
  const res = await fetch(`${API_BASE_URL}/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body, tags, published }),
    credentials: 'init' in Request.prototype ? 'include' : undefined,
  });
  if (!res.ok) throw await handleApiError(res, 'Failed to create post');
  return res.json();
}

export async function updatePostApi(id: string | number, title: string, body: string, tags: string[] = [], published: boolean = true): Promise<Post> {
  const res = await fetch(`${API_BASE_URL}/posts/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body, tags, published }),
    credentials: 'init' in Request.prototype ? 'include' : undefined,
  });
  if (!res.ok) throw await handleApiError(res, 'Failed to update post');
  return res.json();
}

export async function deletePostApi(id: string | number): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/posts/${id}`, {
    method: 'DELETE',
    credentials: 'init' in Request.prototype ? 'include' : undefined,
  });
  if (!res.ok) throw await handleApiError(res, 'Failed to delete post');
}

export async function uploadImageApi(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(`${API_BASE_URL}/uploads`, {
    method: 'POST',
    body: formData,
    credentials: 'init' in Request.prototype ? 'include' : undefined,
  });
  if (!res.ok) throw await handleApiError(res, 'Failed to upload image');
  return res.json();
}

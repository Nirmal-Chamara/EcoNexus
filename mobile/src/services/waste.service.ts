import axios from 'axios';
import { Platform } from 'react-native';
import { apiClient } from './api';
import type {
  ListingInput,
  WasteCategory,
  WasteListing,
  WasteSummary,
} from '../types/waste';

export type { WasteSummary };

export async function getCategories(): Promise<WasteCategory[]> {
  const res = await apiClient.get('/waste/categories');
  return res.data.data;
}

export async function getMyListings(
  scope: 'active' | 'scheduled' | 'history' | 'drafts' = 'active'
): Promise<WasteListing[]> {
  const res = await apiClient.get('/waste/listings/mine', { params: { scope } });
  return res.data.data;
}

export async function getListing(id: string): Promise<WasteListing> {
  const res = await apiClient.get(`/waste/listings/${id}`);
  return res.data.data;
}

export async function getSummary(): Promise<WasteSummary> {
  const res = await apiClient.get('/waste/summary');
  return res.data.data;
}

// Uploads one photo and returns its Cloudinary URL
export async function uploadImage(uri: string): Promise<string> {
  const name = uri.split('/').pop() || 'photo.jpg';
  const ext = name.split('.').pop()?.toLowerCase();
  const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    form.append('image', blob, name);
    const res = await apiClient.post('/waste/uploads', form, {
      timeout: 60000,
    });
    return res.data.data.url;
  }

  form.append('image', { uri, name, type } as unknown as Blob);

  const res = await apiClient.post('/waste/uploads', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000, // photos are slow on mobile data
  });
  return res.data.data.url;
}

export async function createListing(input: ListingInput): Promise<WasteListing> {
  const res = await apiClient.post('/waste/listings', input);
  return res.data.data;
}

export async function updateListing(id: string, input: ListingInput): Promise<WasteListing> {
  const res = await apiClient.put(`/waste/listings/${id}`, input);
  return res.data.data;
}

export async function deleteListing(id: string): Promise<void> {
  await apiClient.delete(`/waste/listings/${id}`);
}

export function errorMessage(e: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError<{ message?: string }>(e)) {
    return e.response?.data?.message ?? e.message ?? fallback;
  }
  if (e instanceof Error) return e.message;
  return fallback;
}
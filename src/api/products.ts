import axios from 'axios';
import type { Product } from '../types';
import { getApiBase } from './config';

const api = axios.create({
  timeout: 30000,
});

api.interceptors.request.use(async (config) => {
  config.baseURL = await getApiBase();
  return config;
});


export interface FetchProductsParams {
  category?: string;
  tag?: string;
  featured?: boolean;
  new_arrival?: boolean;
  best_seller?: boolean;
  search?: string;
  limit?: number;
  skip?: number;
  summary?: boolean;
}

export const fetchProducts = async (params: FetchProductsParams = {}, retries = 2): Promise<Product[]> => {
  try {
    const response = await api.get<Product[]>('/products', { params });
    return response.data;
  } catch (error) {
    if (retries > 0) {
      await new Promise(r => setTimeout(r, 400));
      return fetchProducts(params, retries - 1);
    }
    console.error("FastAPI backend connection failed.", error);
    throw error;
  }
};

export const fetchProductBySlug = async (slug: string): Promise<Product> => {
  try {
    const response = await api.get<Product>(`/products/slug/${slug}`);
    return response.data;
  } catch (error) {
    console.error(`FastAPI backend connection failed for slug: ${slug}`, error);
    throw error;
  }
};

export interface VerifiedProductReview {
  id: string;
  product_id: string;
  product_slug?: string;
  user_id: string;
  author_name: string;
  rating: number;
  title?: string;
  comment: string;
  verified_purchase: boolean;
  created_at: string;
}

export interface ProductReviewsBundle {
  reviews: VerifiedProductReview[];
  avg_rating: number;
  review_count: number;
}

export interface ProductReviewEligibility {
  has_purchased: boolean;
  can_review: boolean;
  already_reviewed: boolean;
  existing_review: VerifiedProductReview | null;
}

export const fetchProductReviews = async (productId: string): Promise<ProductReviewsBundle> => {
  const response = await api.get<ProductReviewsBundle>(`/products/${encodeURIComponent(productId)}/reviews`);
  return response.data;
};

export const fetchProductReviewEligibility = async (
  productId: string,
  token: string
): Promise<ProductReviewEligibility> => {
  const response = await api.get<ProductReviewEligibility>(
    `/products/${encodeURIComponent(productId)}/review-eligibility`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return response.data;
};

export const submitProductReview = async (
  productId: string,
  token: string,
  payload: { rating: number; title?: string; comment: string }
): Promise<{ review: VerifiedProductReview; avg_rating: number; review_count: number }> => {
  const response = await api.post(
    `/products/${encodeURIComponent(productId)}/reviews`,
    payload,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return response.data;
};

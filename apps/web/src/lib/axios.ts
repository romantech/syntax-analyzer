import axiosLib from 'axios';
import { stringify } from 'qs';
import { hasStatisticsConsent } from './product-analytics';

const baseURL =
  import.meta.env.DEV || import.meta.env.MODE === 'mock'
    ? '/api'
    : import.meta.env.VITE_API_BASE_URL_PROD;

export const paramsSerializer = <T>(params: T) => {
  return stringify(params, { arrayFormat: 'repeat' });
};

export const axios = axiosLib.create({
  baseURL,
  withCredentials: true,
  headers: { 'X-Analyzer-Browser': '1' },
});

axios.interceptors.request.use((config) => {
  if (config.headers.get('X-Analyzer-Browser') && hasStatisticsConsent()) {
    config.headers.set('X-Analyzer-Statistics', '1');
  }
  return config;
});

import axios from 'axios';

/** 开发环境走 Vite proxy 时用相对路径；直连后端可设 VITE_API_BASE=http://localhost:3000 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 120_000,
});

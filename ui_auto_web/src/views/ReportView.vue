<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RefreshCw, Eye, Trash2, X, CheckCircle2, XCircle, Loader2, Circle } from 'lucide-vue-next';
import * as api from '../api/reports';
import type { Report } from '../api/types';

const list = ref<Report[]>([]);
const loading = ref(false);
const err = ref('');
const detail = ref<Report | null>(null);

async function load() {
  loading.value = true;
  err.value = '';
  try {
    list.value = await api.fetchReports();
  } catch (e) {
    err.value = String(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function openDetail(id: number) {
  detail.value = await api.fetchReport(id);
}

function closeDetail() {
  detail.value = null;
}

function fmtJson(v: unknown) {
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
}

function formatTime(s: string) {
  try {
    return new Date(s).toLocaleString();
  } catch {
    return s;
  }
}

async function removeReport(id: number) {
  if (!confirm('确定删除该报告？')) return;
  await api.deleteReport(id);
  await load();
}

async function removeDetailReport() {
  if (!detail.value) return;
  if (!confirm('确定删除该报告？')) return;
  await api.deleteReport(detail.value.id);
  detail.value = null;
  await load();
}
</script>

<template>
  <div class="p-6">
    <!-- 标题 -->
    <div class="mb-6">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">报告</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
        执行器写入的运行记录与 Agent 回包摘要
      </p>
    </div>

    <!-- 错误提示 -->
    <div v-if="err" class="err">{{ err }}</div>

    <!-- 工具栏 -->
    <div class="flex items-center gap-3 mb-6">
      <button class="btn icon-btn" type="button" :disabled="loading" title="刷新" @click="load">
        <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
      </button>
    </div>

    <!-- 表格 -->
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th class="w-20">ID</th>
            <th>状态</th>
            <th>用例</th>
            <th>测试集</th>
            <th>时间</th>
            <th class="w-32">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in list" :key="r.id">
            <td class="text-gray-500 dark:text-gray-400">{{ r.id }}</td>
            <td>
              <span
                :class="[
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium',
                  (r.status === 'passed' || r.status === 'success') ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700' :
                  (r.status === 'failed' || r.status === 'error') ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 border border-rose-200 dark:border-rose-700' :
                  (r.status === 'running' || r.status === 'pending') ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-200 dark:border-blue-700' :
                  'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                ]"
              >
                <CheckCircle2 v-if="r.status === 'passed' || r.status === 'success'" class="w-3.5 h-3.5" />
                <XCircle v-else-if="r.status === 'failed' || r.status === 'error'" class="w-3.5 h-3.5" />
                <Loader2 v-else-if="r.status === 'running' || r.status === 'pending'" class="w-3.5 h-3.5 animate-spin" />
                <Circle v-else class="w-3.5 h-3.5" />
                <span class="capitalize">{{ r.status }}</span>
              </span>
            </td>
            <td class="font-medium text-gray-900 dark:text-white">
              {{ r.testCase?.name ?? r.caseId }}
            </td>
            <td class="text-gray-600 dark:text-gray-400">
              {{ r.suite?.name ?? (r.suiteId ?? '—') }}
            </td>
            <td class="text-xs text-gray-500 dark:text-gray-400">
              {{ formatTime(r.createdAt) }}
            </td>
            <td class="action-buttons">
              <button class="icon-btn" type="button" title="查看" @click="openDetail(r.id)">
                <Eye class="w-4 h-4" />
              </button>
              <button class="icon-btn icon-btn-danger" type="button" title="删除" @click="removeReport(r.id)">
                <Trash2 class="w-4 h-4" />
              </button>
            </td>
          </tr>
          <tr v-if="list.length === 0">
            <td colspan="6" class="empty-state">
              暂无报告
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 报告详情弹窗 -->
    <div v-if="detail" class="modal-backdrop" @click.self="closeDetail">
      <div class="modal max-w-3xl">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
            报告 #{{ detail.id }}
          </h2>
          <span
            :class="[
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium',
              (detail.status === 'passed' || detail.status === 'success') ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700' :
              (detail.status === 'failed' || detail.status === 'error') ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 border border-rose-200 dark:border-rose-700' :
              (detail.status === 'running' || detail.status === 'pending') ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-200 dark:border-blue-700' :
              'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
            ]"
          >
            <CheckCircle2 v-if="detail.status === 'passed' || detail.status === 'success'" class="w-3.5 h-3.5" />
            <XCircle v-else-if="detail.status === 'failed' || detail.status === 'error'" class="w-3.5 h-3.5" />
            <Loader2 v-else-if="detail.status === 'running' || detail.status === 'pending'" class="w-3.5 h-3.5 animate-spin" />
            <Circle v-else class="w-3.5 h-3.5" />
            <span class="capitalize">{{ detail.status }}</span>
          </span>
        </div>
        
        <div class="space-y-3 mb-4">
          <div class="flex items-center gap-2 text-sm">
            <span class="text-gray-500 dark:text-gray-400">用例：</span>
            <span class="font-medium text-gray-900 dark:text-white">
              {{ detail.testCase?.name ?? detail.caseId }}
            </span>
          </div>
          <div class="flex items-center gap-2 text-sm">
            <span class="text-gray-500 dark:text-gray-400">测试集：</span>
            <span class="text-gray-900 dark:text-white">
              {{ detail.suite?.name ?? (detail.suiteId ?? '—') }}
            </span>
          </div>
          <div class="flex items-center gap-2 text-sm">
            <span class="text-gray-500 dark:text-gray-400">时间：</span>
            <span class="text-gray-900 dark:text-white">
              {{ formatTime(detail.createdAt) }}
            </span>
          </div>
        </div>

        <div class="mb-4">
          <h3 class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">日志数据</h3>
          <pre class="p-4 rounded-lg bg-gray-900 text-gray-100 text-xs overflow-auto max-h-80 font-mono">{{ fmtJson(detail.logData) }}</pre>
        </div>

        <div class="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <button class="btn icon-btn icon-btn-danger" type="button" title="删除报告" @click="removeDetailReport">
            <Trash2 class="w-4 h-4" />
          </button>
          <button class="btn icon-btn" type="button" title="关闭" @click="closeDetail">
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

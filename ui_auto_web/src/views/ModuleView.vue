<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Plus, RefreshCw, Pencil, Trash2, Check, X } from 'lucide-vue-next';
import * as api from '../api/testModules';
import type { TestModule } from '../api/types';

const list = ref<TestModule[]>([]);
const loading = ref(false);
const err = ref('');
const newName = ref('');
const editingId = ref<number | null>(null);
const editName = ref('');

async function load() {
  loading.value = true;
  err.value = '';
  try {
    list.value = await api.fetchModules();
  } catch (e) {
    err.value = String(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function createModule() {
  const n = newName.value.trim();
  if (!n) return;
  await api.createModule(n);
  newName.value = '';
  await load();
}

function startEdit(m: TestModule) {
  editingId.value = m.id;
  editName.value = m.name;
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit() {
  if (editingId.value == null) return;
  const n = editName.value.trim();
  if (!n) return;
  await api.updateModule(editingId.value, n);
  editingId.value = null;
  await load();
}

async function remove(id: number) {
  if (!confirm('确定删除该模块？其下测试集也会被级联删除。')) return;
  await api.deleteModule(id);
  await load();
}

function fmtDate(s: string) {
  try {
    return new Date(s).toLocaleString();
  } catch {
    return s;
  }
}
</script>

<template>
  <div class="p-6">
    <!-- 标题 -->
    <div class="mb-6">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">模块</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">测试业务模块，用于归类测试集</p>
    </div>

    <!-- 错误提示 -->
    <div v-if="err" class="err">{{ err }}</div>

    <!-- 工具栏 -->
    <div class="flex flex-wrap items-center gap-3 mb-6">
      <input
        v-model="newName"
        class="input w-64"
        type="text"
        placeholder="输入模块名称"
        @keyup.enter="createModule"
      />
      <button class="btn btn-primary icon-btn" type="button" :disabled="loading" title="添加模块" @click="createModule">
        <Plus class="w-4 h-4" />
      </button>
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
            <th>名称</th>
            <th>创建时间</th>
            <th class="w-52">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in list" :key="m.id">
            <td class="text-gray-500 dark:text-gray-400">{{ m.id }}</td>
            <td>
              <template v-if="editingId === m.id">
                <input
                  v-model="editName"
                  class="input w-full"
                  type="text"
                  @keyup.enter="saveEdit"
                />
              </template>
              <template v-else class="font-medium">{{ m.name }}</template>
            </td>
            <td class="text-gray-500 dark:text-gray-400 text-xs">{{ fmtDate(m.createdAt) }}</td>
            <td class="action-buttons">
              <template v-if="editingId === m.id">
                <button class="icon-btn icon-btn-primary" type="button" title="保存" @click="saveEdit">
                  <Check class="w-4 h-4" />
                </button>
                <button class="icon-btn" type="button" title="取消" @click="cancelEdit">
                  <X class="w-4 h-4" />
                </button>
              </template>
              <template v-else>
                <button class="icon-btn" type="button" title="编辑" @click="startEdit(m)">
                  <Pencil class="w-4 h-4" />
                </button>
                <button class="icon-btn icon-btn-danger" type="button" title="删除" @click="remove(m.id)">
                  <Trash2 class="w-4 h-4" />
                </button>
              </template>
            </td>
          </tr>
          <tr v-if="list.length === 0">
            <td colspan="4" class="empty-state">
              暂无模块，点击上方按钮添加
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

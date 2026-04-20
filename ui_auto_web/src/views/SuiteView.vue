<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Plus, RefreshCw, Play, FolderOpen, Pencil, Trash2, Check, X } from 'lucide-vue-next';
import * as modApi from '../api/testModules';
import * as suiteApi from '../api/testSuites';
import * as caseApi from '../api/testCases';
import * as execApi from '../api/executor';
import type { TestModule, TestSuite, TestCase } from '../api/types';

const modules = ref<TestModule[]>([]);
const filterModuleId = ref<number | ''>('');
const createModuleId = ref<number | ''>('');
const suites = ref<TestSuite[]>([]);
const allCases = ref<TestCase[]>([]);
const loading = ref(false);
const err = ref('');

const newName = ref('');
const editingId = ref<number | null>(null);
const editName = ref('');

const suiteCasesOpen = ref(false);
const suiteForCases = ref<TestSuite | null>(null);
const selectedCaseIds = ref<number[]>([]);

// 跟踪正在运行的测试集
const runningSuiteIds = ref<Set<number>>(new Set());

/**
 * 检查测试集是否正在运行
 */
function isRunning(suiteId: number): boolean {
  return runningSuiteIds.value.has(suiteId);
}

/**
 * 运行测试集下的所有用例（并发执行）
 */
async function runSuite(s: TestSuite) {
  // 防重复提交
  if (runningSuiteIds.value.has(s.id)) return;
  if (!s.cases?.length) {
    return;
  }

  err.value = '';
  runningSuiteIds.value.add(s.id);

  try {
    // 并发执行所有用例
    await Promise.allSettled(
      s.cases.map((c) =>
        execApi.startExecution(c.id, s.id).catch((e) => ({
          caseId: c.id,
          error: String(e),
        })),
      ),
    );
  } catch (e) {
    err.value = String(e);
  } finally {
    runningSuiteIds.value.delete(s.id);
  }
}

const suiteModalTitle = computed(() =>
  suiteForCases.value ? `管理用例 — ${suiteForCases.value.name}` : '',
);

async function loadModules() {
  modules.value = await modApi.fetchModules();
}

async function loadSuites() {
  loading.value = true;
  err.value = '';
  try {
    const mid =
      filterModuleId.value === '' ? undefined : Number(filterModuleId.value);
    suites.value = await suiteApi.fetchSuites(mid);
  } catch (e) {
    err.value = String(e);
  } finally {
    loading.value = false;
  }
}

async function loadCases() {
  allCases.value = await caseApi.fetchCases();
}

onMounted(async () => {
  await loadModules();
  await loadCases();
  await loadSuites();
  if (modules.value.length && createModuleId.value === '') {
    createModuleId.value = modules.value[0].id;
  }
});

watch(filterModuleId, async () => {
  try {
    await loadSuites();
  } catch (e) {
    console.error('loadSuites error:', e);
  }
});

async function createSuite() {
  if (createModuleId.value === '') {
    err.value = '请先在「模块」页面添加模块';
    return;
  }
  if (!newName.value.trim()) return;
  await suiteApi.createSuite({
    name: newName.value.trim(),
    moduleId: Number(createModuleId.value),
  });
  newName.value = '';
  await loadSuites();
}

function startEdit(s: TestSuite) {
  editingId.value = s.id;
  editName.value = s.name;
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit() {
  if (editingId.value == null) return;
  const n = editName.value.trim();
  if (!n) return;
  await suiteApi.updateSuite(editingId.value, { name: n });
  editingId.value = null;
  await loadSuites();
}

async function removeSuite(id: number) {
  if (!confirm('确定删除该测试集？')) return;
  await suiteApi.deleteSuite(id);
  await loadSuites();
}

async function openSuiteCases(s: TestSuite) {
  const full = await suiteApi.fetchSuite(s.id);
  suiteForCases.value = full;
  selectedCaseIds.value = (full.cases ?? []).map((c) => c.id);
  suiteCasesOpen.value = true;
}

function onCaseCheck(id: number, e: Event) {
  const checked = (e.target as HTMLInputElement).checked;
  if (checked) {
    if (!selectedCaseIds.value.includes(id)) selectedCaseIds.value.push(id);
  } else {
    selectedCaseIds.value = selectedCaseIds.value.filter((x) => x !== id);
  }
}

async function saveSuiteCases() {
  if (!suiteForCases.value) return;
  await suiteApi.setSuiteCases(suiteForCases.value.id, selectedCaseIds.value);
  suiteCasesOpen.value = false;
  suiteForCases.value = null;
  await loadSuites();
  await loadCases();
}

function caseLabel(c: TestCase) {
  return `#${c.id} ${c.name}`;
}
</script>

<template>
  <div class="p-6">
    <!-- 标题 -->
    <div class="mb-6">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">测试集</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
        隶属于模块；一个测试集可关联多个用例（多对多）
      </p>
    </div>

    <!-- 错误提示 -->
    <div v-if="err" class="err">{{ err }}</div>

    <!-- 工具栏 -->
    <div class="flex flex-wrap items-end gap-3 mb-6">
      <div>
        <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">筛选模块</label>
        <select v-model="filterModuleId" class="select w-40">
          <option value="">全部</option>
          <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>
      <div>
        <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">新建到模块</label>
        <select v-model="createModuleId" class="select w-40">
          <option v-if="!modules.length" value="" disabled>请先添加模块</option>
          <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>
      <div>
        <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">测试集名称</label>
        <input
          v-model="newName"
          class="input w-48"
          type="text"
          placeholder="输入名称"
          :disabled="!modules.length"
          @keyup.enter="createSuite"
        />
      </div>
      <button
        class="btn btn-primary icon-btn"
        type="button"
        :disabled="loading || !newName.trim()"
        title="添加测试集"
        @click="createSuite"
      >
        <Plus class="w-4 h-4" />
      </button>
      <button class="btn icon-btn" type="button" :disabled="loading" title="刷新" @click="loadSuites">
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
            <th>模块</th>
            <th class="w-28">用例数</th>
            <th class="w-80">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in suites" :key="s.id">
            <td class="text-gray-500 dark:text-gray-400">{{ s.id }}</td>
            <td>
              <template v-if="editingId === s.id">
                <input
                  v-model="editName"
                  class="input w-full"
                  type="text"
                  @keyup.enter="saveEdit"
                />
              </template>
              <template v-else>{{ s.name }}</template>
            </td>
            <td>
              <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-100 text-primary-800 dark:bg-primary-900/30 dark:text-primary-300">
                {{ s.module?.name ?? '—' }}
              </span>
            </td>
            <td class="text-center">{{ s.cases?.length ?? 0 }}</td>
            <td class="action-buttons">
              <template v-if="editingId === s.id">
                <button class="icon-btn icon-btn-primary" type="button" title="保存" @click="saveEdit">
                  <Check class="w-4 h-4" />
                </button>
                <button class="icon-btn" type="button" title="取消" @click="cancelEdit">
                  <X class="w-4 h-4" />
                </button>
              </template>
              <template v-else>
                <button
                  class="icon-btn"
                  :class="isRunning(s.id) ? 'icon-btn-warning' : 'icon-btn-success'"
                  type="button"
                  :disabled="isRunning(s.id)"
                  :title="isRunning(s.id) ? '运行中...' : '运行'"
                  @click="runSuite(s)"
                >
                  <RefreshCw v-if="isRunning(s.id)" class="w-4 h-4 animate-spin" />
                  <Play v-else class="w-4 h-4" />
                </button>
                <button class="icon-btn" type="button" title="管理用例" @click="openSuiteCases(s)">
                  <FolderOpen class="w-4 h-4" />
                </button>
                <button class="icon-btn" type="button" title="编辑" @click="startEdit(s)">
                  <Pencil class="w-4 h-4" />
                </button>
                <button class="icon-btn icon-btn-danger" type="button" title="删除" @click="removeSuite(s.id)">
                  <Trash2 class="w-4 h-4" />
                </button>
              </template>
            </td>
          </tr>
          <tr v-if="suites.length === 0">
            <td colspan="5" class="empty-state">
              暂无测试集
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 管理用例弹窗 -->
    <div v-if="suiteCasesOpen" class="modal-backdrop" @click.self="suiteCasesOpen = false">
      <div class="modal">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-white mb-1">
          {{ suiteModalTitle }}
        </h2>
        <p class="text-sm text-gray-500 dark:text-gray-400 mb-4">勾选要纳入该测试集的用例</p>
        
        <div class="max-h-72 overflow-y-auto space-y-2 mb-4">
          <label
            v-for="c in allCases"
            :key="c.id"
            class="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
          >
            <input
              type="checkbox"
              :checked="selectedCaseIds.includes(c.id)"
              class="w-4 h-4 text-primary-600 rounded border-gray-300 dark:border-gray-600 focus:ring-primary-500"
              @change="onCaseCheck(c.id, $event)"
            />
            <span class="text-sm text-gray-700 dark:text-gray-300">{{ caseLabel(c) }}</span>
          </label>
          <div v-if="allCases.length === 0" class="text-center py-4 text-gray-500">
            暂无用例
          </div>
        </div>
        
        <div class="flex gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <button class="btn btn-primary icon-btn" type="button" title="保存" @click="saveSuiteCases">
            <Check class="w-4 h-4" />
          </button>
          <button class="btn icon-btn" type="button" title="取消" @click="suiteCasesOpen = false">
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

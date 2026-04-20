<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Sortable from 'sortablejs';
import { Plus, RefreshCw, Play, Pencil, Trash2, X, Check } from 'lucide-vue-next';
import * as deviceApi from '../api/devices';
import * as suiteApi from '../api/testSuites';
import * as caseApi from '../api/testCases';
import * as execApi from '../api/executor';
import type { Device, TestCase, TestSuite } from '../api/types';

type StepDraft = {
  promptText: string;
  targetDevice: string;
  stepType: 'ACTION' | 'ASSERT';
};

const devices = ref<Device[]>([]);
const suites = ref<TestSuite[]>([]);
const cases = ref<TestCase[]>([]);
const filterSuiteId = ref<number | ''>('');

const loading = ref(false);
const err = ref('');

const showForm = ref(false);
const formMode = ref<'create' | 'edit'>('create');
const editingCaseId = ref<number | null>(null);

const name = ref('');
const description = ref('');
const suiteIds = ref<number[]>([]);
const steps = ref<StepDraft[]>([]);

const listEl = ref<HTMLElement | null>(null);
let sortable: Sortable | null = null;

const newDevice = ref({ serialNo: '', alias: '', status: 'unknown' });
const editingDeviceId = ref<number | null>(null);
const editDevice = ref({ serialNo: '', alias: '', status: '' });

const aliasOptions = ref<string[]>([]);

function syncAliases() {
  aliasOptions.value = devices.value.map((d) => d.alias);
}

async function loadDevices() {
  devices.value = await deviceApi.fetchDevices();
  syncAliases();
}

function startEditDevice(d: Device) {
  editingDeviceId.value = d.id;
  editDevice.value = { serialNo: d.serialNo, alias: d.alias, status: d.status };
}

function cancelEditDevice() {
  editingDeviceId.value = null;
}

async function saveEditDevice() {
  if (editingDeviceId.value == null) return;
  await deviceApi.updateDevice(editingDeviceId.value, {
    serialNo: editDevice.value.serialNo.trim(),
    alias: editDevice.value.alias.trim(),
    status: editDevice.value.status.trim() || 'unknown',
  });
  editingDeviceId.value = null;
  await loadDevices();
}

async function loadSuites() {
  suites.value = await suiteApi.fetchSuites();
}

async function loadCases() {
  loading.value = true;
  err.value = '';
  try {
    const sid = filterSuiteId.value === '' ? undefined : Number(filterSuiteId.value);
    cases.value = await caseApi.fetchCases(sid);
  } catch (e) {
    err.value = String(e);
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await loadDevices();
  await loadSuites();
  await loadCases();
});

watch(filterSuiteId, async () => {
  try {
    await loadCases();
  } catch (e) {
    console.error('loadCases error:', e);
  }
});

async function addDevice() {
  if (!newDevice.value.serialNo.trim() || !newDevice.value.alias.trim()) return;
  await deviceApi.createDevice({
    serialNo: newDevice.value.serialNo.trim(),
    alias: newDevice.value.alias.trim(),
    status: newDevice.value.status || 'unknown',
  });
  newDevice.value = { serialNo: '', alias: '', status: 'unknown' };
  await loadDevices();
}

async function removeDevice(id: number) {
  if (!confirm('删除该设备配置？')) return;
  await deviceApi.deleteDevice(id);
  await loadDevices();
}

function openCreate() {
  formMode.value = 'create';
  editingCaseId.value = null;
  name.value = '';
  description.value = '';
  suiteIds.value = [];
  steps.value = [
    {
      promptText: '',
      targetDevice: aliasOptions.value[0] ?? 'Device_A',
      stepType: 'ACTION',
    },
  ];
  showForm.value = true;
}

async function openEdit(c: TestCase) {
  formMode.value = 'edit';
  editingCaseId.value = c.id;
  const full = await caseApi.fetchCase(c.id);
  name.value = full.name;
  description.value = full.description ?? '';
  suiteIds.value = (full.suites ?? []).map((s) => s.id);
  steps.value =
    (full.steps ?? []).length > 0
      ? (full.steps ?? []).map((s) => ({
          promptText: s.promptText,
          targetDevice: s.targetDevice,
          stepType: s.stepType,
        }))
      : [
          {
            promptText: '',
            targetDevice: aliasOptions.value[0] ?? 'Device_A',
            stepType: 'ACTION',
          },
        ];
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
}

function toggleSuite(id: number, e: Event) {
  const checked = (e.target as HTMLInputElement).checked;
  if (checked) {
    if (!suiteIds.value.includes(id)) suiteIds.value.push(id);
  } else {
    suiteIds.value = suiteIds.value.filter((x) => x !== id);
  }
}

function addStep() {
  steps.value.push({
    promptText: '',
    targetDevice: aliasOptions.value[0] ?? 'Device_A',
    stepType: 'ACTION',
  });
}

function removeStep(i: number) {
  steps.value.splice(i, 1);
}

async function saveForm() {
  const payload = {
    name: name.value.trim(),
    description: description.value.trim() || undefined,
    suiteIds: suiteIds.value,
    steps: steps.value.filter((s) => s.promptText.trim()),
  };
  if (!payload.name) {
    err.value = '请填写用例名称';
    return;
  }
  if (formMode.value === 'create') {
    await caseApi.createCase(payload);
  } else if (editingCaseId.value != null) {
    await caseApi.updateCase(editingCaseId.value, payload);
  }
  showForm.value = false;
  await loadCases();
}

async function removeCase(id: number) {
  if (!confirm('确定删除该用例？')) return;
  await caseApi.deleteCase(id);
  await loadCases();
}

const runSuiteId = ref<number | ''>('');

// 跟踪正在运行中的用例，避免重复提交
const runningCaseIds = ref<Set<number>>(new Set());

/**
 * 检查用例是否正在运行中
 */
function isRunning(caseId: number): boolean {
  return runningCaseIds.value.has(caseId);
}

/**
 * 运行用例（防抖 + 状态禁用）
 */
async function runCase(c: TestCase) {
  // 防重复提交：检查是否已在运行
  if (runningCaseIds.value.has(c.id)) {
    return;
  }

  err.value = '';

  // 标记为运行中
  runningCaseIds.value.add(c.id);

  try {
    const sid = runSuiteId.value === '' ? undefined : Number(runSuiteId.value);
    await execApi.startExecution(c.id, sid);
    // 静默成功，用户可在报告页查看结果
  } catch (e) {
    err.value = String(e);
  } finally {
    // 无论成功或失败，都要移除运行标记
    runningCaseIds.value.delete(c.id);
  }
}

function bindSortable() {
  sortable?.destroy();
  sortable = null;
  if (!listEl.value || !showForm.value) return;
  sortable = Sortable.create(listEl.value, {
    animation: 150,
    handle: '.handle',
    onEnd: (evt) => {
      const moved = steps.value.splice(evt.oldIndex ?? 0, 1)[0];
      steps.value.splice(evt.newIndex ?? 0, 0, moved);
    },
  });
}

watch(
  () => showForm.value,
  async () => {
    await nextTick();
    bindSortable();
  },
);

onUnmounted(() => {
  sortable?.destroy();
});
</script>

<template>
  <div class="p-6 space-y-8">
    <!-- 标题 -->
    <div>
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">测试用例</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
        步骤可拖拽排序；目标设备需先在下方「设备」中配置别名
      </p>
    </div>

    <!-- 错误提示 -->
    <div v-if="err" class="err">{{ err }}</div>

    <!-- 设备管理 -->
    <section class="card p-4">
      <h2 class="text-base font-semibold text-gray-900 dark:text-white mb-4">设备配置</h2>
      <div class="flex flex-wrap items-end gap-3 mb-4">
        <div>
          <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Serial（adb）</label>
          <input v-model="newDevice.serialNo" class="input w-48" placeholder="设备序列号" />
        </div>
        <div>
          <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">别名（与步骤中一致）</label>
          <input v-model="newDevice.alias" class="input w-40" placeholder="Device_A" />
        </div>
        <div>
          <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">状态</label>
          <input v-model="newDevice.status" class="input w-32" placeholder="在线" />
        </div>
        <button class="btn btn-primary icon-btn" type="button" title="添加设备" @click="addDevice">
          <Plus class="w-4 h-4" />
        </button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th class="w-20">ID</th>
              <th>Serial</th>
              <th>别名</th>
              <th>状态</th>
              <th class="w-40">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in devices" :key="d.id">
              <td class="text-gray-500 dark:text-gray-400">{{ d.id }}</td>
              <td>
                <template v-if="editingDeviceId === d.id">
                  <input v-model="editDevice.serialNo" class="input w-full text-xs" />
                </template>
                <template v-else class="font-mono text-xs">{{ d.serialNo }}</template>
              </td>
              <td>
                <template v-if="editingDeviceId === d.id">
                  <input v-model="editDevice.alias" class="input w-full" />
                </template>
                <template v-else>
                  <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-100 text-primary-800 dark:bg-primary-900/30 dark:text-primary-300">
                    {{ d.alias }}
                  </span>
                </template>
              </td>
              <td>
                <template v-if="editingDeviceId === d.id">
                  <input v-model="editDevice.status" class="input w-24" />
                </template>
                <template v-else>
                  <span :class="[
                    'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
                    d.status === 'online' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' :
                    d.status === 'offline' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' :
                    'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                  ]">
                    {{ d.status }}
                  </span>
                </template>
              </td>
              <td class="action-buttons">
                <template v-if="editingDeviceId === d.id">
                  <button class="icon-btn icon-btn-primary" type="button" title="保存" @click="saveEditDevice">
                    <Check class="w-4 h-4" />
                  </button>
                  <button class="icon-btn" type="button" title="取消" @click="cancelEditDevice">
                    <X class="w-4 h-4" />
                  </button>
                </template>
                <template v-else>
                  <button class="icon-btn" type="button" title="编辑" @click="startEditDevice(d)">
                    <Pencil class="w-4 h-4" />
                  </button>
                  <button class="icon-btn icon-btn-danger" type="button" title="删除" @click="removeDevice(d.id)">
                    <Trash2 class="w-4 h-4" />
                  </button>
                </template>
              </td>
            </tr>
            <tr v-if="devices.length === 0">
              <td colspan="5" class="text-center py-4 text-gray-500">暂无设备</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 用例列表 -->
    <section>
      <div class="flex flex-wrap items-end gap-3 mb-4">
        <div>
          <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">按测试集筛选</label>
          <select v-model="filterSuiteId" class="select w-56">
            <option value="">全部</option>
            <option v-for="s in suites" :key="s.id" :value="s.id">
              {{ s.module?.name ? s.module.name + ' / ' : '' }}{{ s.name }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">执行时写入报告的测试集</label>
          <select v-model="runSuiteId" class="select w-48">
            <option value="">不指定</option>
            <option v-for="s in suites" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <button class="btn btn-primary icon-btn" type="button" title="新建用例" @click="openCreate">
          <Plus class="w-4 h-4" />
        </button>
        <button class="btn icon-btn" type="button" :disabled="loading" title="刷新" @click="loadCases">
          <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
        </button>
      </div>

      <!-- 用例表单 -->
      <div v-if="showForm" class="card p-5 mb-6">
        <h3 class="text-base font-semibold text-gray-900 dark:text-white mb-4">
          {{ formMode === 'create' ? '新建用例' : '编辑用例' }}
        </h3>
        
        <div class="space-y-4">
          <div>
            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">名称 *</label>
            <input v-model="name" class="input w-full" type="text" placeholder="输入用例名称" />
          </div>
          
          <div>
            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">描述</label>
            <input v-model="description" class="input w-full" type="text" placeholder="可选描述" />
          </div>
          
          <div>
            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-2">所属测试集（多选）</label>
            <div class="flex flex-wrap gap-2">
              <label
                v-for="s in suites"
                :key="s.id"
                class="flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
                :class="suiteIds.includes(s.id) 
                  ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-800 dark:text-primary-300' 
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'"
              >
                <input
                  type="checkbox"
                  :checked="suiteIds.includes(s.id)"
                  class="sr-only"
                  @change="toggleSuite(s.id, $event)"
                />
                {{ s.name }}
              </label>
            </div>
          </div>
          
          <div>
            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-2">步骤（拖拽排序）</label>
            <div ref="listEl" class="space-y-2">
              <div
                v-for="(s, i) in steps"
                :key="i"
                class="flex items-center gap-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-800"
              >
                <div class="handle cursor-grab text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 select-none">
                  ⋮⋮
                </div>
                <input
                  v-model="s.promptText"
                  class="input flex-1"
                  placeholder="输入 Prompt"
                />
                <select v-model="s.targetDevice" class="select w-36">
                  <option v-if="!aliasOptions.length" value="Device_A">
                    Device_A（请先添加设备）
                  </option>
                  <option v-for="a in aliasOptions" :key="a" :value="a">{{ a }}</option>
                </select>
                <select v-model="s.stepType" class="select w-28">
                  <option value="ACTION">ACTION</option>
                  <option value="ASSERT">ASSERT</option>
                </select>
                <button class="icon-btn icon-btn-danger" type="button" title="删除" @click="removeStep(i)">
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
            <button class="btn mt-2 icon-btn" type="button" title="添加步骤" @click="addStep">
              <Plus class="w-4 h-4" />
            </button>
          </div>
        </div>
        
        <div class="flex gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <button class="btn btn-primary icon-btn" type="button" title="保存" @click="saveForm">
            <Check class="w-4 h-4" />
          </button>
          <button class="btn icon-btn" type="button" title="取消" @click="closeForm">
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- 用例表格 -->
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th class="w-20">ID</th>
              <th>名称</th>
              <th>测试集</th>
              <th class="w-24 text-center">步骤数</th>
              <th class="w-72">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in cases" :key="c.id">
              <td class="text-gray-500 dark:text-gray-400">{{ c.id }}</td>
              <td class="font-medium text-gray-900 dark:text-white">{{ c.name }}</td>
              <td>
                <div class="flex flex-wrap gap-1">
                  <span
                    v-for="suite in (c.suites ?? [])"
                    :key="suite.id"
                    class="inline-flex items-center px-2 py-0.5 rounded text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                  >
                    {{ suite.name }}
                  </span>
                  <span v-if="!c.suites?.length" class="text-gray-400">—</span>
                </div>
              </td>
              <td class="text-center">
                <span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-100 text-amber-800 text-xs font-medium dark:bg-amber-900/30 dark:text-amber-300">
                  {{ c.steps?.length ?? 0 }}
                </span>
              </td>
              <td class="action-buttons">
                <button class="icon-btn" type="button" title="编辑" @click="openEdit(c)">
                  <Pencil class="w-4 h-4" />
                </button>
                <button
                  class="icon-btn"
                  :class="isRunning(c.id) ? 'icon-btn-warning' : 'icon-btn-success'"
                  type="button"
                  :disabled="isRunning(c.id)"
                  :title="isRunning(c.id) ? '运行中...' : '运行'"
                  @click="runCase(c)"
                >
                  <RefreshCw v-if="isRunning(c.id)" class="w-4 h-4 animate-spin" />
                  <Play v-else class="w-4 h-4" />
                </button>
                <button class="icon-btn icon-btn-danger" type="button" title="删除" @click="removeCase(c.id)">
                  <Trash2 class="w-4 h-4" />
                </button>
              </td>
            </tr>
            <tr v-if="cases.length === 0">
              <td colspan="5" class="empty-state">
                暂无用例，点击上方按钮创建
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

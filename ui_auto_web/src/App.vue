<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, RouterView } from 'vue-router';
import { Sun, Moon } from 'lucide-vue-next';

const dark = ref(false);

function toggleTheme() {
  dark.value = !dark.value;
  if (dark.value) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}
</script>

<template>
  <div class="min-h-screen flex" :class="{ dark }">
    <!-- 侧边栏 -->
    <aside class="w-56 border-r border-gray-200 dark:border-gray-700 flex flex-col bg-gray-50 dark:bg-gray-900">
      <div class="p-4 border-b border-gray-200 dark:border-gray-700">
        <h1 class="text-lg font-bold text-gray-900 dark:text-white">UI Auto</h1>
      </div>
      
      <nav class="flex-1 p-3 space-y-1">
        <RouterLink
          to="/modules"
          class="flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors
                 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800"
          active-class="bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
        >
          <span class="w-2 h-2 mr-3 rounded-full bg-primary-500"></span>
          模块
        </RouterLink>
        <RouterLink
          to="/suites"
          class="flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors
                 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800"
          active-class="bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
        >
          <span class="w-2 h-2 mr-3 rounded-full bg-green-500"></span>
          测试集
        </RouterLink>
        <RouterLink
          to="/cases"
          class="flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors
                 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800"
          active-class="bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
        >
          <span class="w-2 h-2 mr-3 rounded-full bg-amber-500"></span>
          用例
        </RouterLink>
        <RouterLink
          to="/reports"
          class="flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors
                 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800"
          active-class="bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
        >
          <span class="w-2 h-2 mr-3 rounded-full bg-purple-500"></span>
          报告
        </RouterLink>
      </nav>
      
      <div class="p-3 border-t border-gray-200 dark:border-gray-700">
        <button
          class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium
                 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors"
          type="button"
          @click="toggleTheme"
        >
          <Moon v-if="!dark" class="w-4 h-4" />
          <Sun v-else class="w-4 h-4" />
          <span>{{ dark ? '浅色模式' : '深色模式' }}</span>
        </button>
      </div>
    </aside>
    
    <!-- 主内容 -->
    <main class="flex-1 bg-white dark:bg-gray-900">
      <RouterView />
    </main>
  </div>
</template>

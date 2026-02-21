<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import {
  AlertTriangle,
  Clipboard,
  Clock3,
  FileCode2,
  Play,
  RotateCcw,
  Share2,
  TerminalSquare,
} from "lucide-vue-next";
import AppButton from "@/components/ui/AppButton.vue";
import AppCard from "@/components/ui/AppCard.vue";
import AppInput from "@/components/ui/AppInput.vue";
import AppModal from "@/components/ui/AppModal.vue";
import MonacoCodeEditor from "@/components/editor/MonacoCodeEditor.vue";
import { createRun, createSnippet, getLanguages, getRun, getSnippet } from "@/lib/api";
import type { LanguageSpec, RunStatus, RunStatusResponse } from "@/types/api";

const route = useRoute();

const languages = ref<LanguageSpec[]>([]);
const selectedLanguageId = ref("");
const code = ref("");
const stdin = ref("");
const runStatus = ref<RunStatus | "idle">("idle");
const runResult = ref<RunStatusResponse | null>(null);
const runError = ref("");
const shareUrl = ref("");
const shareModalOpen = ref(false);
const outputTab = ref<"stdout" | "stderr" | "compile">("stdout");
const mobilePanel = ref<"editor" | "result">("editor");
const snippetBanner = ref("");
const loading = ref({
  languages: false,
  run: false,
  share: false,
  snippet: false,
});
const hydratingSnippet = ref(false);

const terminalStatuses = new Set<RunStatus>(["succeeded", "failed", "timeout", "compile_error"]);
let pollTimer: ReturnType<typeof setInterval> | null = null;

const selectedLanguage = computed(() =>
  languages.value.find((language) => language.id === selectedLanguageId.value),
);

const statusBadgeClass = computed(() => {
  if (runStatus.value === "succeeded") {
    return "badge badge-success";
  }
  if (runStatus.value === "failed" || runStatus.value === "compile_error") {
    return "badge badge-danger";
  }
  if (runStatus.value === "timeout") {
    return "badge badge-warning";
  }
  if (runStatus.value === "running" || runStatus.value === "queued") {
    return "badge badge-info";
  }
  return "badge";
});

const selectedOutput = computed(() => {
  if (!runResult.value) {
    return "";
  }
  if (outputTab.value === "stdout") {
    return runResult.value.stdout || "(stdout 없음)";
  }
  if (outputTab.value === "stderr") {
    return runResult.value.stderr || "(stderr 없음)";
  }
  return runResult.value.compileOutput || "(컴파일 로그 없음)";
});

const resetResult = () => {
  runResult.value = null;
  runStatus.value = "idle";
  runError.value = "";
};

const stopPolling = () => {
  if (!pollTimer) {
    return;
  }
  clearInterval(pollTimer);
  pollTimer = null;
};

const pollRun = async (runId: string) => {
  try {
    const result = await getRun(runId);
    runResult.value = result;
    runStatus.value = result.status;
    if (terminalStatuses.has(result.status)) {
      loading.value.run = false;
      stopPolling();
    }
  } catch (error) {
    runError.value = error instanceof Error ? error.message : "실행 결과 조회 중 오류가 발생했습니다.";
    loading.value.run = false;
    stopPolling();
  }
};

const startPolling = (runId: string) => {
  stopPolling();
  void pollRun(runId);
  pollTimer = setInterval(() => {
    void pollRun(runId);
  }, 1000);
};

const loadLanguages = async () => {
  loading.value.languages = true;
  try {
    const fetched = await getLanguages();
    languages.value = fetched;
    if (!selectedLanguageId.value) {
      const firstLanguage = fetched[0];
      if (firstLanguage) {
        selectedLanguageId.value = firstLanguage.id;
        code.value = firstLanguage.template;
      }
    }
  } finally {
    loading.value.languages = false;
  }
};

const runCode = async () => {
  if (!selectedLanguage.value) {
    return;
  }
  loading.value.run = true;
  runError.value = "";
  runStatus.value = "queued";
  runResult.value = null;
  outputTab.value = "stdout";
  try {
    const created = await createRun({
      languageId: selectedLanguage.value.id,
      code: code.value,
      stdin: stdin.value,
    });
    runStatus.value = created.status;
    startPolling(created.runId);
  } catch (error) {
    loading.value.run = false;
    runStatus.value = "failed";
    runError.value = error instanceof Error ? error.message : "실행 요청에 실패했습니다.";
  }
};

const resolveShareUrl = (url: string, snippetId: string) => {
  try {
    const parsed = new URL(url);
    if (parsed.pathname.startsWith("/s/")) {
      return `${window.location.origin}${parsed.pathname}`;
    }
  } catch {
    return `${window.location.origin}/s/${snippetId}`;
  }
  return `${window.location.origin}/s/${snippetId}`;
};

const createShare = async () => {
  if (!selectedLanguage.value) {
    return;
  }
  loading.value.share = true;
  try {
    const created = await createSnippet({
      languageId: selectedLanguage.value.id,
      code: code.value,
      stdin: stdin.value,
    });
    shareUrl.value = resolveShareUrl(created.url, created.snippetId);
    shareModalOpen.value = true;
  } catch (error) {
    runError.value = error instanceof Error ? error.message : "공유 링크 생성에 실패했습니다.";
  } finally {
    loading.value.share = false;
  }
};

const copyShareUrl = async () => {
  if (!shareUrl.value) {
    return;
  }
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    snippetBanner.value = "공유 링크를 클립보드에 복사했습니다.";
  } catch {
    snippetBanner.value = "클립보드 복사에 실패했습니다. 수동으로 복사해 주세요.";
  }
};

const loadSnippet = async (snippetId: string) => {
  loading.value.snippet = true;
  snippetBanner.value = "";
  try {
    const snippet = await getSnippet(snippetId);
    hydratingSnippet.value = true;
    selectedLanguageId.value = snippet.languageId;
    code.value = snippet.code;
    stdin.value = snippet.stdin;
    resetResult();
    snippetBanner.value = `공유 코드가 로드되었습니다. 만료 시각: ${new Date(snippet.expiresAt).toLocaleString("ko-KR")}`;
  } catch (error) {
    snippetBanner.value = error instanceof Error ? error.message : "공유 링크를 불러오지 못했습니다.";
  } finally {
    hydratingSnippet.value = false;
    loading.value.snippet = false;
  }
};

watch(selectedLanguageId, (nextLanguageId) => {
  if (!nextLanguageId || hydratingSnippet.value) {
    return;
  }
  const language = languages.value.find((item) => item.id === nextLanguageId);
  if (language) {
    code.value = language.template;
    resetResult();
  }
});

watch(
  () => route.params.snippetId,
  (snippetId) => {
    if (typeof snippetId === "string" && snippetId.length > 0) {
      void loadSnippet(snippetId);
    }
  },
);

onMounted(async () => {
  await loadLanguages();
  const snippetId = route.params.snippetId;
  if (typeof snippetId === "string" && snippetId.length > 0) {
    await loadSnippet(snippetId);
  }
});

onUnmounted(() => {
  stopPolling();
});
</script>

<template>
  <main class="retro-grid min-h-screen bg-retro-980 text-retro-100">
    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6">
      <AppCard>
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="space-y-1">
            <h1 class="text-xl font-bold tracking-[0.08em] text-retro-50 sm:text-2xl">VUEDITOR LAB</h1>
            <p class="text-sm text-retro-400">
              Vue 3 + Tailwind CSS 4 기반 멀티언어 실행 플레이그라운드
            </p>
          </div>
          <div class="flex items-center gap-2 text-xs text-retro-500">
            <TerminalSquare :size="14" />
            <span>Docker 샌드박스 · 10초 제한 · 256MB</span>
          </div>
        </div>
      </AppCard>

      <p v-if="snippetBanner" class="rounded-lg border border-retro-600 bg-retro-900 px-3 py-2 text-sm text-retro-200">
        {{ snippetBanner }}
      </p>

      <AppCard title="실행 제어" description="언어 선택 후 코드 실행과 공유 링크 생성을 진행하세요.">
        <div class="grid gap-3 md:grid-cols-[minmax(200px,250px)_1fr]">
          <label class="space-y-2">
            <span class="block text-xs font-semibold uppercase tracking-[0.12em] text-retro-400">언어</span>
            <select v-model="selectedLanguageId" class="input-shell">
              <option v-for="language in languages" :key="language.id" :value="language.id">
                {{ language.label }}
              </option>
            </select>
          </label>
          <div class="flex flex-wrap items-end justify-end gap-2">
            <AppButton variant="secondary" :loading="loading.languages || loading.snippet" @click="loadLanguages">
              <template #icon><RotateCcw :size="16" /></template>
              새로고침
            </AppButton>
            <AppButton variant="secondary" :loading="loading.share" @click="createShare">
              <template #icon><Share2 :size="16" /></template>
              공유 링크
            </AppButton>
            <AppButton :loading="loading.run" @click="runCode">
              <template #icon><Play :size="16" /></template>
              실행
            </AppButton>
          </div>
        </div>
      </AppCard>

      <div class="flex items-center gap-2 md:hidden">
        <AppButton :variant="mobilePanel === 'editor' ? 'primary' : 'ghost'" @click="mobilePanel = 'editor'">
          <template #icon><FileCode2 :size="16" /></template>
          코드
        </AppButton>
        <AppButton :variant="mobilePanel === 'result' ? 'primary' : 'ghost'" @click="mobilePanel = 'result'">
          <template #icon><TerminalSquare :size="16" /></template>
          결과
        </AppButton>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <AppCard
          title="코드 편집기"
          description="Monaco Editor 기반으로 언어별 템플릿을 수정하세요."
          :class="mobilePanel === 'result' ? 'hidden md:block' : ''"
        >
          <MonacoCodeEditor v-model="code" :language="selectedLanguage?.monacoLanguage ?? 'plaintext'" />
          <div class="mt-4">
            <AppInput v-model="stdin" textarea :rows="5" label="표준 입력 (stdin)" placeholder="입력값이 필요하면 여기에 작성" />
          </div>
        </AppCard>

        <AppCard
          title="실행 결과"
          description="stdout / stderr / 컴파일 로그를 탭으로 확인하세요."
          :class="mobilePanel === 'editor' ? 'hidden md:block' : ''"
        >
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <span :class="statusBadgeClass">{{ runStatus }}</span>
              <span v-if="runResult?.timeMs !== null" class="text-xs text-retro-400">
                <Clock3 :size="12" class="mr-1 inline-block" />
                {{ runResult?.timeMs }}ms
              </span>
              <span v-if="runResult?.exitCode !== null" class="text-xs text-retro-500">
                exit {{ runResult?.exitCode }}
              </span>
            </div>
            <div class="flex gap-2">
              <AppButton :variant="outputTab === 'stdout' ? 'primary' : 'ghost'" @click="outputTab = 'stdout'">
                stdout
              </AppButton>
              <AppButton :variant="outputTab === 'stderr' ? 'primary' : 'ghost'" @click="outputTab = 'stderr'">
                stderr
              </AppButton>
              <AppButton :variant="outputTab === 'compile' ? 'primary' : 'ghost'" @click="outputTab = 'compile'">
                compile
              </AppButton>
            </div>
          </div>
          <pre class="output-shell">{{ selectedOutput }}</pre>
          <p v-if="runError" class="mt-3 text-sm text-rose-300">
            <AlertTriangle :size="14" class="mr-1 inline-block" />
            {{ runError }}
          </p>
        </AppCard>
      </div>
    </div>

    <AppModal :open="shareModalOpen" title="공유 링크" @close="shareModalOpen = false">
      <div class="space-y-3">
        <AppInput v-model="shareUrl" readonly />
        <div class="flex justify-end">
          <AppButton @click="copyShareUrl">
            <template #icon><Clipboard :size="16" /></template>
            링크 복사
          </AppButton>
        </div>
      </div>
    </AppModal>
  </main>
</template>

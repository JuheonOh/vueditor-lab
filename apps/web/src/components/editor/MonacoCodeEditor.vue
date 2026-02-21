<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { ensureMonacoConfigured, monaco } from "@/lib/monaco";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    language: string;
    readOnly?: boolean;
  }>(),
  {
    readOnly: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const containerRef = ref<HTMLDivElement | null>(null);
let editor: monaco.editor.IStandaloneCodeEditor | null = null;
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  ensureMonacoConfigured();
  if (!containerRef.value) {
    return;
  }
  editor = monaco.editor.create(containerRef.value, {
    value: props.modelValue,
    language: props.language,
    automaticLayout: true,
    fontFamily: "JetBrains Mono, monospace",
    fontSize: 14,
    tabSize: 2,
    minimap: { enabled: false },
    readOnly: props.readOnly,
    theme: "vueditor-retro",
    lineNumbersMinChars: 3,
  });
  editor.onDidChangeModelContent(() => {
    emit("update:modelValue", editor?.getValue() ?? "");
  });
  resizeObserver = new ResizeObserver(() => editor?.layout());
  resizeObserver.observe(containerRef.value);
});

watch(
  () => props.modelValue,
  (nextValue) => {
    if (!editor) {
      return;
    }
    if (editor.getValue() !== nextValue) {
      editor.setValue(nextValue);
    }
  },
);

watch(
  () => props.language,
  (nextLanguage) => {
    if (!editor) {
      return;
    }
    const model = editor.getModel();
    if (model) {
      monaco.editor.setModelLanguage(model, nextLanguage);
    }
  },
);

watch(
  () => props.readOnly,
  (readOnly) => {
    editor?.updateOptions({ readOnly });
  },
);

onUnmounted(() => {
  resizeObserver?.disconnect();
  editor?.dispose();
});
</script>

<template>
  <div ref="containerRef" class="h-[420px] w-full overflow-hidden rounded-lg border border-retro-700" />
</template>

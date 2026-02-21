<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { X } from "lucide-vue-next";

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
  }>(),
  {
    title: "",
  },
);

const emit = defineEmits<{
  close: [];
}>();

const backdropMouseDown = ref(false);

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && props.open) {
    emit("close");
  }
};

const handleBackdropMouseDown = () => {
  backdropMouseDown.value = true;
};

const handleBackdropClick = () => {
  if (backdropMouseDown.value) {
    emit("close");
  }
  backdropMouseDown.value = false;
};

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
      @mousedown.self="handleBackdropMouseDown"
      @click.self="handleBackdropClick"
    >
      <section class="w-full max-w-xl rounded-xl border border-retro-600 bg-retro-950 p-5 shadow-2xl">
        <header class="mb-4 flex items-center justify-between">
          <h3 class="text-base font-semibold text-retro-100">{{ title }}</h3>
          <button class="text-retro-400 transition hover:text-retro-100" aria-label="close" @click="emit('close')">
            <X :size="18" />
          </button>
        </header>
        <slot />
      </section>
    </div>
  </Teleport>
</template>
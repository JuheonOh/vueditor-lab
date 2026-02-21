<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    variant?: "primary" | "secondary" | "ghost";
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    loading?: boolean;
    block?: boolean;
  }>(),
  {
    variant: "primary",
    type: "button",
    disabled: false,
    loading: false,
    block: false,
  },
);

const classes = computed(() => {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const variantClass = {
    primary:
      "border-retro-200 bg-retro-200 text-retro-950 hover:bg-retro-300 hover:border-retro-300",
    secondary:
      "border-retro-600 bg-retro-900 text-retro-100 hover:border-retro-400 hover:bg-retro-800",
    ghost: "border-transparent bg-transparent text-retro-200 hover:bg-retro-800",
  }[props.variant];
  return [base, variantClass, props.block ? "w-full" : ""].join(" ");
});
</script>

<template>
  <button :type="type" :disabled="disabled || loading" :class="classes">
    <slot name="icon" />
    <span v-if="loading">처리 중...</span>
    <span v-else><slot /></span>
  </button>
</template>

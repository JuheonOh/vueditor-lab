<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: string;
    label?: string;
    placeholder?: string;
    textarea?: boolean;
    rows?: number;
    readonly?: boolean;
  }>(),
  {
    label: undefined,
    placeholder: "",
    textarea: false,
    rows: 4,
    readonly: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const updateValue = (event: Event) => {
  emit("update:modelValue", (event.target as HTMLInputElement | HTMLTextAreaElement).value);
};
</script>

<template>
  <label class="space-y-2">
    <span v-if="label" class="block text-xs font-semibold uppercase tracking-[0.12em] text-retro-400">
      {{ label }}
    </span>
    <textarea
      v-if="textarea"
      :value="modelValue"
      :placeholder="placeholder"
      :rows="rows"
      :readonly="readonly"
      class="input-shell min-h-[130px] resize-y"
      @input="updateValue"
    />
    <input
      v-else
      :value="modelValue"
      :placeholder="placeholder"
      :readonly="readonly"
      class="input-shell"
      @input="updateValue"
    />
  </label>
</template>

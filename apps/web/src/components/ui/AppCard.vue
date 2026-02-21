<script setup lang="ts">
defineProps<{
  title?: string;
  description?: string;
}>();
</script>

<template>
  <section class="card-shell">
    <header v-if="title || description" class="mb-4 space-y-1">
      <h2 v-if="title" class="text-sm font-semibold uppercase tracking-[0.14em] text-retro-300">
        {{ title }}
      </h2>
      <p v-if="description" class="text-sm text-retro-500">
        {{ description }}
      </p>
    </header>
    <slot />
  </section>
</template>

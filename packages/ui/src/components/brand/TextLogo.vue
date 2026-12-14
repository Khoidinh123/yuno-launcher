<!-- SPDX-License-Identifier: GPL-3.0-only; original Yuno replacement -->
<script setup>
defineProps({ animate: { type: Boolean, default: false } })
</script>
<template><span class="yuno-wordmark" :class="{ 'yuno-wordmark-animate': animate }">Yuno Launcher</span></template>
<style scoped>
.yuno-wordmark { display: inline-block; font-weight: 800; white-space: nowrap; letter-spacing: -0.025em; }
.yuno-wordmark-animate { animation: yuno-wordmark-in 0.25s ease-out; }
@keyframes yuno-wordmark-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .yuno-wordmark-animate { animation: none; } }
</style>

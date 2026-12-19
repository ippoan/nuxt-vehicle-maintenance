<script setup lang="ts">
// auth-worker のログイン後の戻り先 (login.vue の callbackPath)。処理は @ippoan/auth-client の AuthCallback にある
import { AuthCallback } from '@ippoan/auth-client'

definePageMeta({ layout: 'auth' })
</script>

<template>
  <AuthCallback redirect-to="/" login-path="/login" />
</template>
